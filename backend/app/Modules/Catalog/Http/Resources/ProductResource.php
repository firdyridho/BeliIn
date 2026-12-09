<?php

namespace App\Modules\Catalog\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $minPrice = $this->variants->min('price_amount') ?? 0;
        $maxPrice = $this->variants->max('price_amount') ?? 0;

        return [
            'id' => $this->id,
            'store_id' => $this->store_id,
            'store_name' => $this->store?->name,
            'store_slug' => $this->store?->slug,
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
            'total_stock' => (int) $this->variants->sum(fn ($variant) => $variant->inventory?->available_quantity ?? 0),
            'average_rating' => $this->reviews_avg_rating !== null ? round((float) $this->reviews_avg_rating, 1) : 0,
            'reviews_count' => (int) ($this->reviews_count ?? 0),
            'primary_image' => $this->images->first()?->file_path,
            'variants' => ProductVariantResource::collection($this->whenLoaded('variants')),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
