<?php

namespace App\Modules\Catalog\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $effectivePrices = $this->variants->map(fn ($v) => $v->effectivePriceAmount());
        $minPrice = $effectivePrices->min() ?? 0;
        $maxPrice = $effectivePrices->max() ?? 0;
        $baseMinPrice = $this->variants->min('price_amount') ?? 0;
        $compareMinPrice = $this->variants->min('compare_at_price_amount');
        $discountPercent = $this->effectiveDiscountPercent();
        $originalPrice = $discountPercent > 0
            ? (int) $baseMinPrice
            : ($compareMinPrice && $compareMinPrice > $minPrice ? (int) $compareMinPrice : null);
        if ($discountPercent === 0 && $originalPrice && $minPrice > 0 && $originalPrice > $minPrice) {
            $discountPercent = (int) round((($originalPrice - $minPrice) / $originalPrice) * 100);
        }

        return [
            'id' => $this->id,
            'store_id' => $this->store_id,
            'store_name' => $this->store?->name,
            'store_slug' => $this->store?->slug,
            'store_city' => $this->store?->city,
            'category_id' => $this->category_id,
            'category_name' => $this->category?->name,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'condition' => $this->condition,
            'status' => $this->status,
            'weight_gram' => $this->weight_gram,
            'min_price' => (int) $minPrice,
            'max_price' => (int) $maxPrice,
            'original_price' => $originalPrice,
            'discount_percent' => $discountPercent,
            'discount_starts_at' => $this->discount_starts_at?->toISOString(),
            'discount_ends_at' => $this->effectiveDiscountEndsAt()?->toISOString(),
            'promo_event_id' => $this->promo_event_id,
            'total_stock' => (int) $this->variants->sum(fn ($variant) => $variant->inventory?->available_quantity ?? 0),
            'average_rating' => $this->reviews_avg_rating !== null ? round((float) $this->reviews_avg_rating, 1) : 0,
            'reviews_count' => (int) ($this->reviews_count ?? 0),
            'primary_image' => $this->images->first()?->file_path,
            'variants' => ProductVariantResource::collection($this->whenLoaded('variants')),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
