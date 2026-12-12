<?php

namespace App\Modules\Shipping\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AnterinTariffRule extends Model
{
    use HasFactory;

    protected $fillable = [
        'service_code',
        'service_name',
        'base_fee',
        'per_km_rate',
        'per_kg_rate',
        'min_fee',
        'estimated_min_days',
        'estimated_max_days',
        'is_active',
        'updated_by',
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
            'is_active' => 'boolean',
        ];
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
