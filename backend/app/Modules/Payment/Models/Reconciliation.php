<?php

namespace App\Modules\Payment\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Reconciliation extends Model
{
    use HasFactory;

    protected $fillable = [
        'reference_number',
        'period_start',
        'period_end',
        'expected_payments_total',
        'ledger_credits_total',
        'seller_payouts_total',
        'refunds_total',
        'net_expected_cash',
        'net_ledger_cash',
        'discrepancy_amount',
        'status',
        'notes',
        'created_by',
        'resolved_by',
        'resolved_at',
    ];

    protected function casts(): array
    {
        return [
            'period_start' => 'date',
            'period_end' => 'date',
            'expected_payments_total' => 'integer',
            'ledger_credits_total' => 'integer',
            'seller_payouts_total' => 'integer',
            'refunds_total' => 'integer',
            'net_expected_cash' => 'integer',
            'net_ledger_cash' => 'integer',
            'discrepancy_amount' => 'integer',
            'resolved_at' => 'datetime',
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function resolver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resolved_by');
    }

    public function adjustments(): HasMany
    {
        return $this->hasMany(FinancialAdjustment::class);
    }
}
