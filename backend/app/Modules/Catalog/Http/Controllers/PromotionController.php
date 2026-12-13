<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Traits\ApiResponse;
use App\Modules\Catalog\Http\Resources\ProductResource;
use App\Modules\Catalog\Models\Banner;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\PromoEvent;
use App\Modules\Catalog\Models\SellerAd;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PromotionController extends Controller
{
    use ApiResponse;
    public function homeShowcase()
    {
        $now = now();

        $activeBanners = Banner::query()
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', $now))
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get();

        $activeAds = SellerAd::query()
            ->with(['store', 'product.variants.inventory', 'product.images', 'product.category', 'product.promoEvent'])
            ->where('status', 'active')
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', $now))
            ->latest()
            ->get();

        $activeEvents = PromoEvent::query()
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', $now))
            ->orderByDesc('is_featured')
            ->orderBy('ends_at')
            ->get();

        $featuredEvent = $activeEvents->first();

        $discountedProducts = Product::query()
            ->with(['store', 'category', 'variants.inventory', 'images', 'promoEvent'])
            ->withCount('reviews')
            ->withAvg('reviews', 'rating')
            ->where('status', 'published')
            ->where(function ($q) use ($now) {
                $q->where(function ($sq) use ($now) {
                    $sq->whereNotNull('discount_percent')
                        ->where('discount_percent', '>', 0)
                        ->where(fn ($t) => $t->whereNull('discount_starts_at')->orWhere('discount_starts_at', '<=', $now))
                        ->where(fn ($t) => $t->whereNull('discount_ends_at')->orWhere('discount_ends_at', '>=', $now));
                })->orWhereHas('promoEvent', function ($eq) use ($now) {
                    $eq->where('is_active', true)
                        ->where(fn ($t) => $t->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
                        ->where(fn ($t) => $t->whereNull('ends_at')->orWhere('ends_at', '>=', $now));
                });
            })
            ->latest()
            ->limit(12)
            ->get();

        $heroBanners = $activeBanners->where('placement', 'hero_main')->values()->map(fn ($b) => [
            'id' => 'banner-'.$b->id,
            'source' => 'admin',
            'title' => $b->title,
            'subtitle' => $b->subtitle,
            'badge_text' => $b->badge_text ?: 'Promo Resmi BeliIn',
            'cta_label' => $b->cta_label ?: 'Belanja Sekarang',
            'cta_url' => $b->cta_url ?: '/catalog',
            'image_url' => $b->image_url,
            'bg_gradient' => $b->bg_gradient,
        ])->concat(
            $activeAds->where('placement', 'hero_carousel')->values()->map(fn ($ad) => [
                'id' => 'ad-'.$ad->id,
                'ad_id' => $ad->id,
                'source' => 'seller_ad',
                'store_name' => $ad->store?->name,
                'title' => $ad->title,
                'subtitle' => $ad->subtitle,
                'badge_text' => $ad->badge_text ?: 'Iklan Toko',
                'cta_label' => $ad->discount_percent ? "Diskon {$ad->discount_percent}%" : 'Lihat Penawaran',
                'cta_url' => $ad->cta_url ?: ($ad->product ? "/products/{$ad->product->slug}" : ($ad->store ? "/stores/{$ad->store->slug}" : '/catalog')),
                'image_url' => $ad->image_url,
                'bg_gradient' => 'from-blue-700 via-indigo-700 to-cyan-600',
            ])
        )->values();

        $promoSplits = $activeBanners->where('placement', 'promo_split')->values()->map(fn ($b) => [
            'id' => 'banner-'.$b->id,
            'source' => 'admin',
            'title' => $b->title,
            'subtitle' => $b->subtitle,
            'badge_text' => $b->badge_text ?: 'Event Spesial',
            'cta_label' => $b->cta_label ?: 'Jelajahi',
            'cta_url' => $b->cta_url ?: '/catalog',
            'image_url' => $b->image_url,
            'bg_gradient' => $b->bg_gradient,
        ])->concat(
            $activeAds->where('placement', 'promo_split')->values()->map(fn ($ad) => [
                'id' => 'ad-'.$ad->id,
                'ad_id' => $ad->id,
                'source' => 'seller_ad',
                'store_name' => $ad->store?->name,
                'title' => $ad->title,
                'subtitle' => $ad->subtitle,
                'badge_text' => $ad->badge_text ?: 'Promo Seller',
                'cta_label' => 'Belanja Sekarang',
                'cta_url' => $ad->cta_url ?: ($ad->product ? "/products/{$ad->product->slug}" : ($ad->store ? "/stores/{$ad->store->slug}" : '/catalog')),
                'image_url' => $ad->image_url,
                'bg_gradient' => 'from-amber-400 via-orange-400 to-amber-500',
            ])
        )->values();

        $promotedProducts = $activeAds
            ->where('placement', 'featured_product')
            ->map(fn ($ad) => $ad->product)
            ->filter(fn ($p) => $p && $p->status === 'published')
            ->unique('id')
            ->values();

        $topBar = $activeBanners->firstWhere('placement', 'top_bar');

        return $this->successResponse([
            'top_bar' => $topBar ? [
                'title' => $topBar->title,
                'subtitle' => $topBar->subtitle,
                'cta_url' => $topBar->cta_url ?: '/catalog',
            ] : ($featuredEvent ? [
                'title' => "{$featuredEvent->title} — Diskon hingga {$featuredEvent->discount_percent}%!",
                'subtitle' => $featuredEvent->subtitle,
                'cta_url' => '/catalog?promo=flash',
            ] : null),
            'hero_banners' => $heroBanners,
            'promo_splits' => $promoSplits,
            'featured_event' => $featuredEvent ? [
                'id' => $featuredEvent->id,
                'title' => $featuredEvent->title,
                'slug' => $featuredEvent->slug,
                'subtitle' => $featuredEvent->subtitle,
                'badge_text' => $featuredEvent->badge_text,
                'banner_image_url' => $featuredEvent->banner_image_url,
                'bg_gradient' => $featuredEvent->bg_gradient,
                'discount_percent' => $featuredEvent->discount_percent,
                'starts_at' => $featuredEvent->starts_at?->toISOString(),
                'ends_at' => $featuredEvent->ends_at?->toISOString(),
            ] : null,
            'events' => $activeEvents->map(fn ($e) => [
                'id' => $e->id,
                'title' => $e->title,
                'subtitle' => $e->subtitle,
                'badge_text' => $e->badge_text,
                'discount_percent' => $e->discount_percent,
                'starts_at' => $e->starts_at?->toISOString(),
                'ends_at' => $e->ends_at?->toISOString(),
            ]),
            'discounted_products' => ProductResource::collection($discountedProducts),
            'promoted_products' => ProductResource::collection($promotedProducts),
        ]);
    }

    public function trackAdClick(int $id)
    {
        $ad = SellerAd::findOrFail($id);
        $ad->increment('clicks_count');

        return $this->successResponse(['clicks_count' => $ad->clicks_count]);
    }

    public function uploadBannerImage(Request $request)
    {
        $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $path = $request->file('image')->store('banners', 'public');

        return $this->successResponse([
            'path' => $path,
            'url' => '/api/v1/media/'.$path,
        ], 'Gambar banner berhasil diunggah.');
    }

    // ==================== ADMIN BANNERS ====================

    public function adminBanners()
    {
        return $this->successResponse(
            Banner::orderBy('sort_order')->orderByDesc('id')->get()
        );
    }

    public function storeBanner(Request $request)
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'badge_text' => ['nullable', 'string', 'max:60'],
            'cta_label' => ['nullable', 'string', 'max:60'],
            'cta_url' => ['nullable', 'string', 'max:255'],
            'image_url' => ['nullable', 'string', 'max:255'],
            'bg_gradient' => ['nullable', 'string', 'max:120'],
            'placement' => ['required', 'in:top_bar,hero_main,hero_side,promo_split'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $data['created_by'] = $request->user()->id;
        $data['is_active'] = $data['is_active'] ?? true;
        $banner = Banner::create($data);

        return $this->successResponse($banner, 'Banner berhasil dibuat.', 201);
    }

    public function updateBanner(Request $request, int $id)
    {
        $banner = Banner::findOrFail($id);
        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:160'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'badge_text' => ['nullable', 'string', 'max:60'],
            'cta_label' => ['nullable', 'string', 'max:60'],
            'cta_url' => ['nullable', 'string', 'max:255'],
            'image_url' => ['nullable', 'string', 'max:255'],
            'bg_gradient' => ['nullable', 'string', 'max:120'],
            'placement' => ['sometimes', 'in:top_bar,hero_main,hero_side,promo_split'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $banner->update($data);

        return $this->successResponse($banner, 'Banner berhasil diperbarui.');
    }

    public function deleteBanner(int $id)
    {
        Banner::findOrFail($id)->delete();

        return $this->successResponse(null, 'Banner berhasil dihapus.');
    }

    // ==================== ADMIN PROMO EVENTS ====================

    public function adminEvents()
    {
        $events = PromoEvent::withCount('products')->orderByDesc('is_featured')->latest()->get();

        return $this->successResponse($events);
    }

    public function storeEvent(Request $request)
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'badge_text' => ['nullable', 'string', 'max:60'],
            'banner_image_url' => ['nullable', 'string', 'max:255'],
            'bg_gradient' => ['nullable', 'string', 'max:120'],
            'discount_percent' => ['required', 'integer', 'min:1', 'max:90'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'is_active' => ['nullable', 'boolean'],
            'is_featured' => ['nullable', 'boolean'],
            'product_ids' => ['nullable', 'array'],
            'product_ids.*' => ['integer', 'exists:products,id'],
        ]);

        if (! empty($data['is_featured'])) {
            PromoEvent::query()->update(['is_featured' => false]);
        }

        $event = PromoEvent::create([
            'title' => $data['title'],
            'slug' => Str::slug($data['title']).'-'.Str::random(4),
            'subtitle' => $data['subtitle'] ?? null,
            'badge_text' => $data['badge_text'] ?? 'Flash Deal',
            'banner_image_url' => $data['banner_image_url'] ?? null,
            'bg_gradient' => $data['bg_gradient'] ?? 'from-blue-700 via-blue-600 to-indigo-700',
            'discount_percent' => $data['discount_percent'],
            'starts_at' => $data['starts_at'] ?? now(),
            'ends_at' => $data['ends_at'] ?? now()->addDays(3),
            'is_active' => $data['is_active'] ?? true,
            'is_featured' => $data['is_featured'] ?? true,
            'created_by' => $request->user()->id,
        ]);

        if (! empty($data['product_ids'])) {
            Product::whereIn('id', $data['product_ids'])->update(['promo_event_id' => $event->id]);
        }

        return $this->successResponse($event->loadCount('products'), 'Event promo berhasil dibuat.', 201);
    }

    public function updateEvent(Request $request, int $id)
    {
        $event = PromoEvent::findOrFail($id);
        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:160'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'badge_text' => ['nullable', 'string', 'max:60'],
            'banner_image_url' => ['nullable', 'string', 'max:255'],
            'bg_gradient' => ['nullable', 'string', 'max:120'],
            'discount_percent' => ['sometimes', 'integer', 'min:1', 'max:90'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'is_active' => ['nullable', 'boolean'],
            'is_featured' => ['nullable', 'boolean'],
            'product_ids' => ['nullable', 'array'],
            'product_ids.*' => ['integer', 'exists:products,id'],
        ]);

        if (! empty($data['is_featured'])) {
            PromoEvent::where('id', '!=', $event->id)->update(['is_featured' => false]);
        }

        $event->update($data);

        if (array_key_exists('product_ids', $data)) {
            Product::where('promo_event_id', $event->id)->update(['promo_event_id' => null]);
            if (! empty($data['product_ids'])) {
                Product::whereIn('id', $data['product_ids'])->update(['promo_event_id' => $event->id]);
            }
        }

        return $this->successResponse($event->fresh()->loadCount('products'), 'Event promo diperbarui.');
    }

    public function deleteEvent(int $id)
    {
        $event = PromoEvent::findOrFail($id);
        Product::where('promo_event_id', $event->id)->update(['promo_event_id' => null]);
        $event->delete();

        return $this->successResponse(null, 'Event promo dihapus.');
    }

    public function adminSellerAds()
    {
        $ads = SellerAd::with(['store:id,name,slug', 'product:id,name,slug'])->latest()->get();

        return $this->successResponse($ads);
    }

    public function updateAdminSellerAdStatus(Request $request, int $id)
    {
        $data = $request->validate([
            'status' => ['required', 'in:active,paused,rejected'],
        ]);
        $ad = SellerAd::findOrFail($id);
        $ad->update(['status' => $data['status']]);

        return $this->successResponse($ad, 'Status iklan seller diperbarui.');
    }

    // ==================== SELLER ADS & DISCOUNTS ====================

    public function sellerEvents()
    {
        $events = PromoEvent::where('is_active', true)
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
            ->orderBy('ends_at')
            ->get();

        return $this->successResponse($events);
    }

    public function sellerAds(Request $request)
    {
        $store = $request->user()->seller?->store;
        if (! $store) {
            return $this->errorResponse('Toko tidak ditemukan.', 404);
        }

        $ads = SellerAd::with('product:id,name,slug')
            ->where('store_id', $store->id)
            ->latest()
            ->get();

        return $this->successResponse($ads);
    }

    public function storeSellerAd(Request $request)
    {
        $store = $request->user()->seller?->store;
        if (! $store) {
            return $this->errorResponse('Toko tidak ditemukan.', 404);
        }

        $data = $request->validate([
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
            'title' => ['required', 'string', 'max:160'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'badge_text' => ['nullable', 'string', 'max:60'],
            'image_url' => ['nullable', 'string', 'max:255'],
            'cta_url' => ['nullable', 'string', 'max:255'],
            'placement' => ['required', 'in:hero_carousel,promo_split,featured_product'],
            'discount_percent' => ['nullable', 'integer', 'min:1', 'max:90'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
        ]);

        if (! empty($data['product_id'])) {
            $ownsProduct = Product::where('id', $data['product_id'])->where('store_id', $store->id)->exists();
            if (! $ownsProduct) {
                return $this->errorResponse('Produk bukan milik toko Anda.', 403);
            }
        }

        $ad = SellerAd::create([
            ...$data,
            'store_id' => $store->id,
            'badge_text' => $data['badge_text'] ?? 'Pilihan Seller',
            'status' => 'active',
        ]);

        return $this->successResponse($ad->load('product:id,name,slug'), 'Iklan toko berhasil ditayangkan.', 201);
    }

    public function updateSellerAd(Request $request, int $id)
    {
        $store = $request->user()->seller?->store;
        $ad = SellerAd::where('id', $id)->where('store_id', $store?->id)->firstOrFail();

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:160'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'badge_text' => ['nullable', 'string', 'max:60'],
            'image_url' => ['nullable', 'string', 'max:255'],
            'cta_url' => ['nullable', 'string', 'max:255'],
            'placement' => ['sometimes', 'in:hero_carousel,promo_split,featured_product'],
            'discount_percent' => ['nullable', 'integer', 'min:1', 'max:90'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'status' => ['sometimes', 'in:active,paused'],
        ]);

        $ad->update($data);

        return $this->successResponse($ad, 'Iklan toko diperbarui.');
    }

    public function deleteSellerAd(Request $request, int $id)
    {
        $store = $request->user()->seller?->store;
        SellerAd::where('id', $id)->where('store_id', $store?->id)->firstOrFail()->delete();

        return $this->successResponse(null, 'Iklan toko dihapus.');
    }

    public function updateProductDiscount(Request $request, int $id)
    {
        $store = $request->user()->seller?->store;
        if (! $store) {
            return $this->errorResponse('Toko tidak ditemukan.', 404);
        }

        $product = Product::where('id', $id)->where('store_id', $store->id)->firstOrFail();
        $data = $request->validate([
            'discount_percent' => ['nullable', 'integer', 'min:0', 'max:90'],
            'discount_starts_at' => ['nullable', 'date'],
            'discount_ends_at' => ['nullable', 'date'],
            'promo_event_id' => ['nullable', 'integer', 'exists:promo_events,id'],
        ]);

        $discountPercent = ($data['discount_percent'] ?? 0) > 0 ? (int) $data['discount_percent'] : null;

        $product->update([
            'discount_percent' => $discountPercent,
            'discount_starts_at' => $discountPercent ? ($data['discount_starts_at'] ?? now()) : null,
            'discount_ends_at' => $discountPercent ? ($data['discount_ends_at'] ?? now()->addDays(7)) : null,
            'promo_event_id' => $data['promo_event_id'] ?? $product->promo_event_id,
        ]);

        return $this->successResponse(new ProductResource($product->fresh(['store', 'category', 'variants.inventory', 'images', 'promoEvent'])), 'Diskon produk diperbarui.');
    }
}
