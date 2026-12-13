<?php

namespace App\Modules\Catalog\Models;

use App\Modules\Seller\Models\Store;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SellerAd extends Model
{
    use HasFactory;

    protected $fillable = [
        'store_id',
        'product_id',
        'title',
        'subtitle',
        'badge_text',
        'image_url',
        'cta_url',
        'placement',
        'discount_percent',
        'starts_at',
        'ends_at',
        'status',
        'views_count',
        'clicks_count',
    ];

    protected function casts(): array
    {
        return [
            'discount_percent' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'views_count' => 'integer',
            'clicks_count' => 'integer',
        ];
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
