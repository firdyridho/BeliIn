<?php

namespace App\Modules\Payment\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FinancialPolicy extends Model
{
    use HasFactory;

    protected $fillable = [
        'commission_mode',
        'buyer_service_fee_type',
        'buyer_service_fee_value',
        'buyer_service_fee_max',
        'seller_payout_fee_type',
        'seller_payout_fee_value',
        'min_payout_amount',
        'payout_auto_approve',
        'reservation_ttl_minutes',
        'updated_by',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'buyer_service_fee_value' => 'integer',
            'buyer_service_fee_max' => 'integer',
            'seller_payout_fee_value' => 'integer',
            'min_payout_amount' => 'integer',
            'payout_auto_approve' => 'boolean',
            'reservation_ttl_minutes' => 'integer',
        ];
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
