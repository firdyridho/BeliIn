<?php

namespace App\Modules\Admin\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Auth\Models\UserNotification;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductReview;
use App\Modules\Order\Models\ReturnPolicy;
use App\Modules\Order\Models\ReturnRequest;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ModerationController extends Controller
{
    use ApiResponse;

    public function overview(): JsonResponse
    {
        $publishedProducts = Product::where('status', 'published')->count();
        $archivedProducts = Product::where('status', 'archived')->count();
        $publishedReviews = ProductReview::where('status', 'published')->count();
        $hiddenReviews = ProductReview::where('status', 'hidden')->count();
        $disputedReturns = ReturnRequest::whereIn('status', ['seller_rejected', 'requested'])->count();
        $pendingVerification = ReturnRequest::where('status', 'requested')->count();
        $resolvedDisputes = ReturnRequest::whereIn('status', ['moderator_approved', 'moderator_rejected', 'seller_approved', 'refunded', 'closed'])->count();

        return $this->successResponse([
            'summary' => [
                'published_products' => $publishedProducts,
                'archived_products' => $archivedProducts,
                'published_reviews' => $publishedReviews,
                'hidden_reviews' => $hiddenReviews,
                'disputed_returns' => $disputedReturns,
                'pending_verification_returns' => $pendingVerification,
                'resolved_disputes' => $resolvedDisputes,
            ],
        ], 'Moderation overview retrieved');
    }

    public function products(Request $request): JsonResponse
    {
        $query = Product::with(['store:id,name,slug', 'category:id,name', 'variants:id,product_id,price_amount', 'images'])
            ->latest();

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhereHas('store', fn ($sq) => $sq->where('name', 'like', "%{$search}%"));
            });
        }

        $products = $query->paginate(30);

        return $this->successResponse(
            $products->getCollection()->map(fn (Product $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'status' => $p->status,
                'condition' => $p->condition,
                'store_name' => $p->store?->name ?? '-',
                'store_slug' => $p->store?->slug,
                'category_name' => $p->category?->name ?? '-',
                'min_price' => (int) ($p->variants->min('price_amount') ?? 0),
                'primary_image' => $p->images->first()?->file_path,
                'created_at' => $p->created_at?->toISOString(),
            ]),
            'Moderation products retrieved',
            200,
            [
                'current_page' => $products->currentPage(),
                'total' => $products->total(),
                'per_page' => $products->perPage(),
                'last_page' => $products->lastPage(),
            ]
        );
    }

    public function updateProductStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:published,archived,draft'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $product = Product::with('store.seller')->findOrFail($id);
        $product->update([
            'status' => $validated['status'],
            'published_at' => $validated['status'] === 'published'
                ? ($product->published_at ?? now())
                : $product->published_at,
        ]);

        $sellerUserId = $product->store?->seller?->user_id;
        if ($validated['status'] === 'archived' && $sellerUserId) {
            UserNotification::notify(
                $sellerUserId,
                'Produk Diturunkan oleh Moderator',
                "Produk \"{$product->name}\" diarsipkan sementara. ".($validated['reason'] ? "Alasan: {$validated['reason']}" : ''),
                '/seller/dashboard',
                'warning'
            );
        }

        return $this->successResponse([
            'id' => $product->id,
            'status' => $product->status,
        ], 'Status moderasi produk diperbarui');
    }

    public function reviews(Request $request): JsonResponse
    {
        $query = ProductReview::with(['product:id,name,slug', 'store:id,name', 'buyer:id,name,email'])
            ->latest();

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('comment', 'like', "%{$search}%")
                    ->orWhereHas('product', fn ($pq) => $pq->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('buyer', fn ($bq) => $bq->where('name', 'like', "%{$search}%"));
            });
        }

        $reviews = $query->paginate(30);

        return $this->successResponse(
            $reviews->getCollection()->map(fn (ProductReview $rev) => [
                'id' => $rev->id,
                'product_name' => $rev->product?->name ?? '-',
                'product_slug' => $rev->product?->slug,
                'store_name' => $rev->store?->name ?? '-',
                'buyer_name' => $rev->buyer?->name ?? '-',
                'rating' => $rev->rating,
                'comment' => $rev->comment,
                'images' => $rev->images_json ?? [],
                'seller_reply' => $rev->seller_reply,
                'status' => $rev->status,
                'created_at' => $rev->created_at?->toISOString(),
            ]),
            'Moderation reviews retrieved',
            200,
            [
                'current_page' => $reviews->currentPage(),
                'total' => $reviews->total(),
                'per_page' => $reviews->perPage(),
                'last_page' => $reviews->lastPage(),
            ]
        );
    }

    public function updateReviewStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:published,hidden'],
        ]);

        $review = ProductReview::with('store')->findOrFail($id);
        $review->update(['status' => $validated['status']]);

        if ($review->store) {
            $avgStore = ProductReview::where('store_id', $review->store_id)
                ->where('status', 'published')
                ->avg('rating');
            $review->store->update([
                'rating_summary' => $avgStore ? round((float) $avgStore, 2) : 0,
            ]);
        }

        return $this->successResponse([
            'id' => $review->id,
            'status' => $review->status,
        ], 'Status moderasi ulasan diperbarui');
    }

    public function disputes(Request $request): JsonResponse
    {
        $query = ReturnRequest::with([
            'buyer:id,name,email',
            'store:id,name',
            'order:id,order_number',
            'sellerOrder:id,seller_order_number',
            'sellerOrder.items.product:id,name,return_window_days,return_policy_note',
            'moderator:id,name',
        ])
            ->latest();

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('return_number', 'like', "%{$search}%")
                    ->orWhereHas('order', fn ($oq) => $oq->where('order_number', 'like', "%{$search}%"))
                    ->orWhereHas('store', fn ($sq) => $sq->where('name', 'like', "%{$search}%"));
            });
        }

        $returns = $query->paginate(30);

        return $this->successResponse(
            $returns->getCollection()->map(fn (ReturnRequest $r) => [
                'id' => $r->id,
                'return_number' => $r->return_number,
                'order_id' => $r->order_id,
                'order_number' => $r->order?->order_number,
                'seller_order_id' => $r->seller_order_id,
                'seller_order_number' => $r->sellerOrder?->seller_order_number,
                'buyer_name' => $r->buyer?->name ?? '-',
                'store_name' => $r->store?->name ?? '-',
                'reason_code' => $r->reason_code,
                'reason_detail' => $r->reason_detail,
                'evidence_image' => $r->evidence_image,
                'refund_amount' => (int) $r->refund_amount,
                'status' => $r->status,
                'moderator_name' => $r->moderator?->name,
                'moderator_note' => $r->moderator_note,
                'moderator_reviewed_at' => $r->moderator_reviewed_at?->toISOString(),
                'seller_note' => $r->seller_note,
                'finance_note' => $r->finance_note,
                'product_return_policies' => $r->sellerOrder?->items
                    ? $r->sellerOrder->items->map(fn ($it) => [
                        'product_name' => $it->product_name_snapshot,
                        'return_window_days' => $it->product?->return_window_days,
                        'return_policy_note' => $it->product?->return_policy_note,
                    ])->values()
                    : [],
                'created_at' => $r->created_at?->toISOString(),
            ]),
            'Moderation disputes retrieved'
        );
    }

    public function resolveDispute(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'decision' => ['required', 'string', 'in:escalate_refund,close'],
            'moderator_note' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $returnRequest = ReturnRequest::findOrFail($id);

        if (in_array($returnRequest->status, ['refunded', 'closed'], true)) {
            return $this->errorResponse('Sengketa retur ini sudah selesai diproses.', 422, null, 'ALREADY_RESOLVED');
        }

        if ($validated['decision'] === 'escalate_refund') {
            $returnRequest->update([
                'status' => 'seller_approved',
                'seller_note' => trim('[Keputusan Moderator] '.$validated['moderator_note']),
            ]);

            UserNotification::notify(
                $returnRequest->buyer_id,
                'Sengketa Retur Disetujui Moderator',
                "Retur {$returnRequest->return_number} dieskalasi oleh Moderator ke tim Finance untuk pencairan refund.",
                "/orders/{$returnRequest->order_id}",
                'info'
            );

            return $this->successResponse([
                'id' => $returnRequest->id,
                'status' => $returnRequest->status,
            ], 'Sengketa dieskalasi ke tim Finance untuk pencairan refund.');
        }

        $returnRequest->update([
            'status' => 'closed',
            'finance_note' => trim('[Ditutup Moderator] '.$validated['moderator_note']),
            'resolved_by' => $request->user()->id,
            'resolved_at' => now(),
        ]);

        UserNotification::notify(
            $returnRequest->buyer_id,
            'Sengketa Retur Ditutup Moderator',
            "Retur {$returnRequest->return_number} ditutup oleh Moderator. Catatan: {$validated['moderator_note']}",
            "/orders/{$returnRequest->order_id}",
            'warning'
        );

        return $this->successResponse([
            'id' => $returnRequest->id,
            'status' => $returnRequest->status,
        ], 'Sengketa retur ditutup oleh Moderator.');
    }

    public function verifyReturn(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'decision' => ['required', 'string', 'in:approve,reject'],
            'moderator_note' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $returnRequest = ReturnRequest::with(['store.seller'])->findOrFail($id);
        if ($returnRequest->status !== 'requested') {
            return $this->errorResponse(
                'Pengajuan retur ini sudah diverifikasi Moderator sebelumnya.',
                422,
                null,
                'INVALID_RETURN_STATUS'
            );
        }

        $nextStatus = $validated['decision'] === 'approve' ? 'moderator_approved' : 'moderator_rejected';

        $returnRequest->update([
            'status' => $nextStatus,
            'moderator_id' => $request->user()->id,
            'moderator_note' => trim($validated['moderator_note']),
            'moderator_reviewed_at' => now(),
        ]);

        if ($nextStatus === 'moderator_approved') {
            if ($sellerUserId = $returnRequest->store?->seller?->user_id) {
                UserNotification::notify(
                    $sellerUserId,
                    'Retur Lolos Verifikasi Moderator',
                    "Pengajuan retur {$returnRequest->return_number} dinyatakan memenuhi standar oleh Moderator. Silakan tinjau & setujui/tolak di menu Retur Seller.",
                    '/seller/dashboard',
                    'return'
                );
            }
            UserNotification::notify(
                $returnRequest->buyer_id,
                'Retur Lolos Pengecekan Standar Moderator',
                "Pengajuan retur {$returnRequest->return_number} lolos verifikasi Moderator dan diteruskan ke Seller untuk persetujuan akhir.",
                "/orders/{$returnRequest->order_id}",
                'info'
            );
        } else {
            UserNotification::notify(
                $returnRequest->buyer_id,
                'Retur Tidak Memenuhi Standar Aplikasi',
                "Pengajuan retur {$returnRequest->return_number} ditolak Moderator: ".trim($validated['moderator_note']),
                "/orders/{$returnRequest->order_id}",
                'warning'
            );
        }

        return $this->successResponse([
            'id' => $returnRequest->id,
            'status' => $returnRequest->status,
            'moderator_note' => $returnRequest->moderator_note,
            'moderator_reviewed_at' => $returnRequest->moderator_reviewed_at?->toISOString(),
        ], $nextStatus === 'moderator_approved'
            ? 'Retur lolos standar aplikasi & diteruskan ke Toko/Seller.'
            : 'Retur ditolak Moderator karena tidak memenuhi standar aplikasi.');
    }

    public function showReturnPolicy(): JsonResponse
    {
        return $this->successResponse(ReturnPolicy::active()->toApiArray(), 'Global return policy retrieved');
    }

    public function updateReturnPolicy(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'min_return_window_days' => ['required', 'integer', 'min:1', 'max:30'],
            'max_return_window_days' => ['required', 'integer', 'min:1', 'max:90', 'gte:min_return_window_days'],
            'require_evidence_image' => ['required', 'boolean'],
            'allowed_reason_codes' => ['required', 'array', 'min:1'],
            'allowed_reason_codes.*' => ['string', 'in:damaged,wrong_item,not_as_described,missing_parts,other'],
            'policy_guidelines' => ['required', 'string', 'min:10', 'max:2000'],
        ]);

        $policy = ReturnPolicy::active();
        $policy->update([
            'min_return_window_days' => (int) $validated['min_return_window_days'],
            'max_return_window_days' => (int) $validated['max_return_window_days'],
            'require_evidence_image' => (bool) $validated['require_evidence_image'],
            'allowed_reason_codes_json' => array_values(array_unique($validated['allowed_reason_codes'])),
            'policy_guidelines' => trim($validated['policy_guidelines']),
            'updated_by' => $request->user()->id,
        ]);

        return $this->successResponse($policy->fresh('updater:id,name')->toApiArray(), 'Standar retur global berhasil diperbarui.');
    }
}
