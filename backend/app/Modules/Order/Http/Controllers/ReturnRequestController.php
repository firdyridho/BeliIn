<?php

namespace App\Modules\Order\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Auth\Models\UserNotification;
use App\Modules\Order\Models\ReturnPolicy;
use App\Modules\Order\Models\ReturnRequest;
use App\Modules\Order\Models\SellerOrder;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ReturnRequestController extends Controller
{
    use ApiResponse;

    public function publicPolicy(): JsonResponse
    {
        return $this->successResponse(ReturnPolicy::active()->toApiArray(), 'Platform return policy retrieved');
    }

    public function uploadEvidence(Request $request): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ]);

        $path = Storage::disk('public')->putFile('returns', $request->file('image'));

        return $this->successResponse([
            'path' => $path,
            'url' => '/api/v1/media/'.$path,
        ], 'Return evidence uploaded successfully', 201);
    }

    public function buyerIndex(Request $request): JsonResponse
    {
        $returns = ReturnRequest::with(['store:id,name', 'order:id,order_number', 'sellerOrder:id,seller_order_number,seller_status', 'moderator:id,name'])
            ->where('buyer_id', $request->user()->id)
            ->latest()
            ->get();

        return $this->successResponse(
            $returns->map(fn (ReturnRequest $r) => $this->transformReturn($r)),
            'Buyer return requests retrieved'
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'seller_order_id' => ['required', 'integer', 'exists:seller_orders,id'],
            'reason_code' => ['required', 'string', 'in:damaged,wrong_item,not_as_described,missing_parts,other'],
            'reason_detail' => ['required', 'string', 'min:10', 'max:1500'],
            'evidence_image' => ['nullable', 'string', 'max:255'],
        ]);

        $sellerOrder = SellerOrder::with(['order', 'store', 'items.product', 'shipment'])->findOrFail($validated['seller_order_id']);
        $order = $sellerOrder->order;

        if (! $order || $order->buyer_id !== $request->user()->id) {
            return $this->errorResponse('Pesanan tidak ditemukan pada akun Anda.', 403, null, 'FORBIDDEN');
        }

        if (! in_array($sellerOrder->seller_status, ['delivered', 'completed'], true)) {
            return $this->errorResponse(
                'Pengajuan retur hanya dapat dilakukan untuk pesanan yang sudah tiba / selesai.',
                422,
                null,
                'RETURN_NOT_ELIGIBLE'
            );
        }

        $policy = ReturnPolicy::active();
        if ($policy->require_evidence_image && empty($validated['evidence_image'])) {
            return $this->errorResponse(
                'Sesuai standar retur platform, bukti foto wajib diunggah.',
                422,
                null,
                'RETURN_EVIDENCE_REQUIRED'
            );
        }

        $allowedReasons = $policy->allowed_reason_codes_json ?? ReturnPolicy::DEFAULT_ALLOWED_REASONS;
        if (! in_array($validated['reason_code'], $allowedReasons, true)) {
            return $this->errorResponse(
                'Alasan retur yang dipilih tidak termasuk dalam standar retur platform.',
                422,
                null,
                'RETURN_REASON_NOT_ALLOWED'
            );
        }

        // Effective window: product custom window cannot be less than platform minimum standard
        $productWindowDays = $sellerOrder->items
            ->map(fn ($it) => $it->product?->return_window_days)
            ->filter()
            ->max();
        $effectiveWindowDays = max(
            (int) $policy->min_return_window_days,
            (int) ($productWindowDays ?? $policy->min_return_window_days)
        );
        $deliveredAt = $sellerOrder->completed_at ?? $sellerOrder->shipment?->delivered_at;
        if ($deliveredAt && $deliveredAt->copy()->addDays($effectiveWindowDays)->isPast()) {
            return $this->errorResponse(
                "Batas waktu pengajuan retur ({$effectiveWindowDays} hari setelah paket diterima) sudah terlewati.",
                422,
                null,
                'RETURN_WINDOW_EXPIRED'
            );
        }

        $hasActive = ReturnRequest::where('seller_order_id', $sellerOrder->id)
            ->whereIn('status', ['requested', 'moderator_approved', 'seller_approved', 'refunded'])
            ->exists();

        if ($hasActive) {
            return $this->errorResponse(
                'Sudah terdapat pengajuan retur aktif atau selesai untuk paket pesanan ini.',
                422,
                null,
                'RETURN_ALREADY_EXISTS'
            );
        }

        $refundAmount = max(0, (int) ($sellerOrder->subtotal_amount - $sellerOrder->discount_amount));
        $returnNumber = 'RET-'.date('Ymd').'-'.strtoupper(Str::random(6));

        $returnRequest = ReturnRequest::create([
            'return_number' => $returnNumber,
            'order_id' => $order->id,
            'seller_order_id' => $sellerOrder->id,
            'buyer_id' => $request->user()->id,
            'store_id' => $sellerOrder->store_id,
            'reason_code' => $validated['reason_code'],
            'reason_detail' => trim($validated['reason_detail']),
            'evidence_image' => $validated['evidence_image'] ?? null,
            'refund_amount' => $refundAmount,
            'status' => 'requested',
        ]);

        // Notify moderators & admins to inspect against return standard before seller review
        $moderators = User::whereHas('roles', fn ($q) => $q->whereIn('slug', ['moderator', 'admin']))->get();
        foreach ($moderators as $mod) {
            UserNotification::notify(
                $mod->id,
                'Pengajuan Retur Baru Perlu Verifikasi Standar',
                "Retur {$returnNumber} menunggu pengecekan standar aplikasi & produk oleh Moderator sebelum diteruskan ke toko.",
                '/moderation',
                'return'
            );
        }

        $returnRequest->load(['store:id,name', 'order:id,order_number', 'sellerOrder:id,seller_order_number,seller_status', 'moderator:id,name']);

        return $this->successResponse(
            $this->transformReturn($returnRequest),
            'Pengajuan retur dikirim untuk dicek kesesuaian standarnya oleh Moderator.',
            201
        );
    }

    public function sellerIndex(Request $request): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller || ! $seller->store) {
            return $this->errorResponse('Toko tidak ditemukan untuk akun ini', 404);
        }

        $returns = ReturnRequest::with([
            'buyer:id,name,email',
            'order:id,order_number',
            'sellerOrder:id,seller_order_number,seller_status',
            'sellerOrder.items',
            'moderator:id,name',
        ])
            ->where('store_id', $seller->store->id)
            ->latest()
            ->get();

        return $this->successResponse(
            $returns->map(fn (ReturnRequest $r) => $this->transformReturn($r)),
            'Seller return requests retrieved'
        );
    }

    public function sellerRespond(Request $request, int $id): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller || ! $seller->store) {
            return $this->errorResponse('Toko tidak ditemukan untuk akun ini', 404);
        }

        $validated = $request->validate([
            'decision' => ['required', 'string', 'in:approve,reject'],
            'seller_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $returnRequest = ReturnRequest::with(['order', 'store.seller'])->where('store_id', $seller->store->id)->findOrFail($id);

        if ($returnRequest->status === 'requested') {
            return $this->errorResponse(
                'Pengajuan retur harus dicek kesesuaian standarnya oleh Moderator terlebih dahulu.',
                422,
                null,
                'AWAITING_MODERATOR_VERIFICATION'
            );
        }

        if ($returnRequest->status !== 'moderator_approved') {
            return $this->errorResponse(
                'Pengajuan retur ini belum lolos standar Moderator atau sudah ditanggapi sebelumnya.',
                422,
                null,
                'INVALID_RETURN_STATUS'
            );
        }

        $nextStatus = $validated['decision'] === 'approve' ? 'seller_approved' : 'seller_rejected';

        $returnRequest->update([
            'status' => $nextStatus,
            'seller_note' => isset($validated['seller_note']) ? trim($validated['seller_note']) : null,
        ]);

        if ($nextStatus === 'seller_approved') {
            $financeUsers = User::whereHas('roles', fn ($q) => $q->whereIn('slug', ['finance', 'admin']))->get();
            foreach ($financeUsers as $fin) {
                UserNotification::notify(
                    $fin->id,
                    'Retur Disetujui Toko — Siap Pencairan Finance',
                    "Retur {$returnRequest->return_number} sudah lolos Moderator & disetujui toko. Siap diproses pencairan refund.",
                    "/finance/returns/{$returnRequest->id}",
                    'finance'
                );
            }
            UserNotification::notify(
                $returnRequest->buyer_id,
                'Retur Disetujui Toko',
                "Toko menyetujui retur {$returnRequest->return_number}. Tim Finance sedang memproses pencairan dana Anda.",
                "/orders/{$returnRequest->order_id}",
                'success'
            );
        } else {
            UserNotification::notify(
                $returnRequest->buyer_id,
                'Retur Ditolak Toko',
                "Toko menolak retur {$returnRequest->return_number}. Moderator dapat meninjau sengketa apabila diperlukan.",
                "/orders/{$returnRequest->order_id}",
                'warning'
            );
        }

        $returnRequest->load(['buyer:id,name,email', 'store:id,name', 'order:id,order_number', 'sellerOrder:id,seller_order_number,seller_status', 'moderator:id,name']);

        return $this->successResponse(
            $this->transformReturn($returnRequest),
            $nextStatus === 'seller_approved'
                ? 'Retur disetujui dan diteruskan ke tim Finance BeliIn untuk pencairan dana.'
                : 'Retur ditolak dengan catatan toko.'
        );
    }

    private function transformReturn(ReturnRequest $r): array
    {
        return [
            'id' => $r->id,
            'return_number' => $r->return_number,
            'order_id' => $r->order_id,
            'order_number' => $r->order?->order_number,
            'seller_order_id' => $r->seller_order_id,
            'seller_order_number' => $r->sellerOrder?->seller_order_number,
            'store_id' => $r->store_id,
            'store_name' => $r->store?->name,
            'buyer_id' => $r->buyer_id,
            'buyer_name' => $r->buyer?->name,
            'reason_code' => $r->reason_code,
            'reason_detail' => $r->reason_detail,
            'evidence_image' => $r->evidence_image,
            'refund_amount' => (int) $r->refund_amount,
            'status' => $r->status,
            'moderator_id' => $r->moderator_id,
            'moderator_name' => $r->moderator?->name,
            'moderator_note' => $r->moderator_note,
            'moderator_reviewed_at' => $r->moderator_reviewed_at?->toISOString(),
            'seller_note' => $r->seller_note,
            'finance_note' => $r->finance_note,
            'resolved_at' => $r->resolved_at?->toISOString(),
            'created_at' => $r->created_at?->toISOString(),
        ];
    }
}
