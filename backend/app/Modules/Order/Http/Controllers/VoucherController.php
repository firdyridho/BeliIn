<?php

namespace App\Modules\Order\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Order\Models\Voucher;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VoucherController extends Controller
{
    use ApiResponse;

    public function publicIndex(): JsonResponse
    {
        $vouchers = Voucher::where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>=', now()))
            ->orderByDesc('id')
            ->get()
            ->filter(fn (Voucher $v) => $v->usage_limit === null || $v->used_count < $v->usage_limit)
            ->values();

        return $this->successResponse(
            $vouchers->map(fn (Voucher $v) => [
                'id' => $v->id,
                'code' => $v->code,
                'title' => $v->title,
                'discount_type' => $v->discount_type,
                'discount_value' => $v->discount_value,
                'min_subtotal' => $v->min_subtotal,
                'max_discount' => $v->max_discount,
            ]),
            'Active vouchers retrieved'
        );
    }

    public function validateCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'subtotal' => ['required', 'integer', 'min:0'],
        ]);

        $code = strtoupper(trim($validated['code']));
        $voucher = Voucher::where('code', $code)->first();

        if (! $voucher) {
            return $this->errorResponse('Kode voucher tidak ditemukan.', 404, null, 'VOUCHER_NOT_FOUND');
        }

        $subtotal = (int) $validated['subtotal'];
        if ($err = $voucher->validateForSubtotal($subtotal)) {
            return $this->errorResponse($err, 422, null, 'VOUCHER_INVALID');
        }

        $discountAmount = $voucher->computeDiscount($subtotal);

        return $this->successResponse([
            'code' => $voucher->code,
            'title' => $voucher->title,
            'discount_type' => $voucher->discount_type,
            'discount_amount' => $discountAmount,
        ], 'Voucher valid dan berhasil diterapkan');
    }

    public function adminIndex(): JsonResponse
    {
        $vouchers = Voucher::latest()->get();

        return $this->successResponse($vouchers, 'Admin vouchers retrieved');
    }

    public function adminStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:40', 'unique:vouchers,code'],
            'title' => ['required', 'string', 'max:120'],
            'discount_type' => ['required', 'string', 'in:fixed,percent'],
            'discount_value' => ['required', 'integer', 'min:1'],
            'min_subtotal' => ['nullable', 'integer', 'min:0'],
            'max_discount' => ['nullable', 'integer', 'min:0'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
        ]);

        $voucher = Voucher::create([
            'code' => strtoupper(trim($validated['code'])),
            'title' => trim($validated['title']),
            'discount_type' => $validated['discount_type'],
            'discount_value' => (int) $validated['discount_value'],
            'min_subtotal' => (int) ($validated['min_subtotal'] ?? 0),
            'max_discount' => isset($validated['max_discount']) ? (int) $validated['max_discount'] : null,
            'usage_limit' => isset($validated['usage_limit']) ? (int) $validated['usage_limit'] : null,
            'is_active' => true,
        ]);

        return $this->successResponse($voucher, 'Voucher promo berhasil dibuat', 201);
    }

    public function adminToggle(int $id): JsonResponse
    {
        $voucher = Voucher::findOrFail($id);
        $voucher->update(['is_active' => ! $voucher->is_active]);

        return $this->successResponse($voucher, 'Status voucher diperbarui');
    }

    public function adminDestroy(int $id): JsonResponse
    {
        $voucher = Voucher::findOrFail($id);
        $voucher->delete();

        return $this->successResponse(null, 'Voucher dihapus');
    }
}
