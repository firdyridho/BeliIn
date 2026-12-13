<?php

namespace App\Modules\Catalog\Models;

use App\Modules\Seller\Models\Store;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Product extends Model
{
    use HasFactory;

    protected $fillable = [
        'store_id',
        'category_id',
        'name',
        'slug',
        'description',
        'condition',
        'status',
        'weight_gram',
        'length_mm',
        'width_mm',
        'height_mm',
        'return_window_days',
        'return_policy_note',
        'discount_percent',
        'discount_starts_at',
        'discount_ends_at',
        'promo_event_id',
        'published_at',
    ];

    protected function casts(): array
    {
        return [
            'weight_gram' => 'integer',
            'return_window_days' => 'integer',
            'discount_percent' => 'integer',
            'discount_starts_at' => 'datetime',
            'discount_ends_at' => 'datetime',
            'published_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function ($product) {
            if (empty($product->slug)) {
                $product->slug = Str::slug($product->name).'-'.Str::random(5);
            }
        });
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(ProductReview::class)->where('status', 'published')->latest();
    }

    public function promoEvent(): BelongsTo
    {
        return $this->belongsTo(PromoEvent::class, 'promo_event_id');
    }

    public function effectiveDiscountPercent(): int
    {
        $now = now();
        $sellerDiscount = 0;
        if (($this->discount_percent ?? 0) > 0) {
            $afterStart = ! $this->discount_starts_at || $now->gte($this->discount_starts_at);
            $beforeEnd = ! $this->discount_ends_at || $now->lte($this->discount_ends_at);
            if ($afterStart && $beforeEnd) {
                $sellerDiscount = (int) $this->discount_percent;
            }
        }

        $eventDiscount = 0;
        if ($this->promo_event_id && $this->promoEvent && $this->promoEvent->isCurrentlyRunning()) {
            $eventDiscount = (int) $this->promoEvent->discount_percent;
        }

        return max($sellerDiscount, $eventDiscount);
    }

    public function effectiveDiscountEndsAt(): ?\Illuminate\Support\Carbon
    {
        $now = now();
        if (($this->discount_percent ?? 0) > 0 && $this->discount_ends_at && $now->lte($this->discount_ends_at)) {
            return $this->discount_ends_at;
        }
        if ($this->promo_event_id && $this->promoEvent && $this->promoEvent->isCurrentlyRunning()) {
            return $this->promoEvent->ends_at;
        }

        return null;
    }
}
