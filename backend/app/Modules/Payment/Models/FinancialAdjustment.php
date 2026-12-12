<?php

namespace App\Modules\Payment\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FinancialAdjustment extends Model
{
    use HasFactory;

    public $timestamps = false;

    protected $fillable = [
        'reconciliation_id',
        'ledger_entry_id',
        'account_owner_type',
        'account_owner_id',
        'adjustment_type',
        'direction',
        'amount',
        'reason',
        'created_by',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'account_owner_id' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    public function reconciliation(): BelongsTo
    {
        return $this->belongsTo(Reconciliation::class);
    }

    public function ledgerEntry(): BelongsTo
    {
        return $this->belongsTo(FinancialLedgerEntry::class, 'ledger_entry_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
