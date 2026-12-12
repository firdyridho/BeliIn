<?php

namespace App\Modules\Payment\Models;

use App\Modules\Order\Models\OrderItem;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Seller\Models\Store;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CommissionSnapshot extends Model
{
    use HasFactory;

    public $timestamps = false;

    protected $fillable = [
        'order_item_id',
        'seller_order_id',
        'store_id',
        'commission_rule_id',
        'scope_type',
        'rate_basis_points',
        'fixed_amount',
        'commission_amount',
        'snapshot_json',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'rate_basis_points' => 'integer',
            'fixed_amount' => 'integer',
            'commission_amount' => 'integer',
            'snapshot_json' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function orderItem(): BelongsTo
    {
        return $this->belongsTo(OrderItem::class);
    }

    public function sellerOrder(): BelongsTo
    {
        return $this->belongsTo(SellerOrder::class);
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function rule(): BelongsTo
    {
        return $this->belongsTo(CommissionRule::class, 'commission_rule_id');
    }
}
