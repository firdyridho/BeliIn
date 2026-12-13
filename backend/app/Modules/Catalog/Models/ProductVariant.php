<?php

namespace App\Modules\Catalog\Models;

use App\Modules\Inventory\Models\Inventory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ProductVariant extends Model
{
    use HasFactory;

    protected $fillable = [
        'product_id',
        'sku',
        'variant_name',
        'attributes_json',
        'price_amount',
        'compare_at_price_amount',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'attributes_json' => 'array',
            'price_amount' => 'integer',
            'compare_at_price_amount' => 'integer',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function inventory(): HasOne
    {
        return $this->hasOne(Inventory::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class, 'variant_id');
    }

    public function effectivePriceAmount(): int
    {
        $base = (int) $this->price_amount;
        $discount = $this->product ? $this->product->effectiveDiscountPercent() : 0;
        if ($discount <= 0 || $discount >= 100) {
            return $base;
        }

        return (int) max(100, round($base * (100 - $discount) / 100));
    }

    public function originalPriceAmount(): ?int
    {
        $discount = $this->product ? $this->product->effectiveDiscountPercent() : 0;
        if ($discount > 0) {
            return (int) $this->price_amount;
        }

        return $this->compare_at_price_amount ? (int) $this->compare_at_price_amount : null;
    }
}
