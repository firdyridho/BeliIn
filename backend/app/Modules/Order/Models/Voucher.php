<?php

namespace App\Modules\Order\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Voucher extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'title',
        'discount_type',
        'discount_value',
        'min_subtotal',
        'max_discount',
        'usage_limit',
        'used_count',
        'is_active',
        'starts_at',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'discount_value' => 'integer',
            'min_subtotal' => 'integer',
            'max_discount' => 'integer',
            'usage_limit' => 'integer',
            'used_count' => 'integer',
            'is_active' => 'boolean',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    public function validateForSubtotal(int $subtotal): ?string
    {
        if (! $this->is_active) {
            return 'Voucher ini sedang tidak aktif.';
        }
        if ($this->starts_at && now()->lt($this->starts_at)) {
            return 'Periode promo voucher ini belum dimulai.';
        }
        if ($this->expires_at && now()->gt($this->expires_at)) {
            return 'Voucher promo ini sudah kedaluwarsa.';
        }
        if ($this->usage_limit !== null && $this->used_count >= $this->usage_limit) {
            return 'Kuota pemakaian voucher sudah habis.';
        }
        if ($subtotal < $this->min_subtotal) {
            return 'Minimal belanja untuk voucher ini adalah Rp '.number_format($this->min_subtotal, 0, ',', '.').'.';
        }

        return null;
    }

    public function computeDiscount(int $subtotal): int
    {
        if ($this->discount_type === 'percent') {
            $raw = (int) round($subtotal * ($this->discount_value / 100));
            if ($this->max_discount !== null && $this->max_discount > 0) {
                return min($raw, $this->max_discount, $subtotal);
            }

            return min($raw, $subtotal);
        }

        $capped = $this->max_discount !== null && $this->max_discount > 0
            ? min($this->discount_value, $this->max_discount)
            : $this->discount_value;

        return min($capped, $subtotal);
    }
}
