<?php

namespace App\Modules\Seller\Http\Resources;

use App\Modules\Catalog\Models\ProductReview;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StoreResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $reviewQuery = ProductReview::where('store_id', $this->id)->where('status', 'published');
        $totalReviews = (int) (clone $reviewQuery)->count();
        $overallAvg = $totalReviews > 0 ? round((float) (clone $reviewQuery)->avg('rating'), 2) : (float) ($this->rating_summary ?? 0);
        $breakdown = [];
        for ($star = 5; $star >= 1; $star--) {
            $breakdown[(string) $star] = (int) (clone $reviewQuery)->where('rating', $star)->count();
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'logo_path' => $this->logo_path,
            'banner_path' => $this->banner_path,
            'city' => $this->city,
            'province' => $this->province,
            'address_line' => $this->address_line,
            'latitude' => $this->latitude !== null ? (float) $this->latitude : null,
            'longitude' => $this->longitude !== null ? (float) $this->longitude : null,
            'status' => $this->status,
            'rating_summary' => $overallAvg,
            'total_reviews' => $totalReviews,
            'rating_breakdown' => $breakdown,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
