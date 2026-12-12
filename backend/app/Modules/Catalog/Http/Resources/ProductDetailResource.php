<?php

namespace App\Modules\Catalog\Http\Resources;

use App\Modules\Order\Models\ReturnPolicy;
use App\Modules\Seller\Http\Resources\StoreResource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductDetailResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $appPolicy = ReturnPolicy::active();
        $effectiveReturnDays = $this->return_window_days
            ? max($appPolicy->min_return_window_days, (int) $this->return_window_days)
            : (int) $appPolicy->min_return_window_days;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'condition' => $this->condition,
            'status' => $this->status,
            'weight_gram' => $this->weight_gram,
            'return_window_days' => $this->return_window_days !== null ? (int) $this->return_window_days : null,
            'effective_return_window_days' => $effectiveReturnDays,
            'return_policy_note' => $this->return_policy_note,
            'platform_return_policy' => $appPolicy->toApiArray(),
            'dimensions' => [
                'length_mm' => $this->length_mm,
                'width_mm' => $this->width_mm,
                'height_mm' => $this->height_mm,
            ],
            'category' => new CategoryResource($this->whenLoaded('category')),
            'store' => new StoreResource($this->whenLoaded('store')),
            'variants' => ProductVariantResource::collection($this->whenLoaded('variants')),
            'average_rating' => $this->reviews_avg_rating !== null ? round((float) $this->reviews_avg_rating, 1) : 0,
            'reviews_count' => (int) ($this->reviews_count ?? 0),
            'images' => $this->images->map(fn ($img) => [
                'id' => $img->id,
                'file_path' => $img->file_path,
                'variant_id' => $img->variant_id,
            ]),
            'published_at' => $this->published_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
