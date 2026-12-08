<?php

namespace App\Modules\Seller\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SellerPayoutAccount extends Model
{
    use HasFactory;

    protected $fillable = [
        'seller_id',
        'account_type',
        'provider_name',
        'holder_name',
        'account_number_masked',
        'account_number_last4',
        'expiry_month',
        'expiry_year',
        'card_theme',
        'is_default',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'is_default' => 'boolean',
        ];
    }

    public function seller(): BelongsTo
    {
        return $this->belongsTo(Seller::class);
    }

    public function payouts(): HasMany
    {
        return $this->hasMany(SellerPayout::class, 'payout_account_id');
    }
}
