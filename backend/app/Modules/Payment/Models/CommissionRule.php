<?php

namespace App\Modules\Payment\Models;

use App\Models\User;
use App\Modules\Catalog\Models\Category;
use App\Modules\Seller\Models\Store;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CommissionRule extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'scope_type',
        'category_id',
        'store_id',
        'rate_basis_points',
        'fixed_amount',
        'priority',
        'effective_from',
        'effective_until',
        'status',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'rate_basis_points' => 'integer',
            'fixed_amount' => 'integer',
            'priority' => 'integer',
            'effective_from' => 'datetime',
            'effective_until' => 'datetime',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
