<?php

namespace App\Modules\Shipping\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AnterinTariffProposal extends Model
{
    use HasFactory;

    protected $fillable = [
        'service_code',
        'base_fee',
        'per_km_rate',
        'per_kg_rate',
        'min_fee',
        'estimated_min_days',
        'estimated_max_days',
        'reason',
        'status',
        'proposed_by',
        'reviewed_by',
        'review_note',
        'reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'base_fee' => 'integer',
            'per_km_rate' => 'integer',
            'per_kg_rate' => 'integer',
            'min_fee' => 'integer',
            'estimated_min_days' => 'integer',
            'estimated_max_days' => 'integer',
            'reviewed_at' => 'datetime',
        ];
    }

    public function proposer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'proposed_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
