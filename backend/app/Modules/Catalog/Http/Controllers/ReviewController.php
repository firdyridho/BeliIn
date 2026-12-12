<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductReview;
use App\Modules\Order\Models\OrderItem;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ReviewController extends Controller
{
    use ApiResponse;

    public function productReviews(string $idOrSlug): JsonResponse
    {
        $product = Product::where('slug', $idOrSlug)
            ->orWhere('id', is_numeric($idOrSlug) ? (int) $idOrSlug : 0)
            ->firstOrFail();

        $reviews = ProductReview::with(['buyer:id,name', 'orderItem:id,variant_name_snapshot'])
            ->where('product_id', $product->id)
            ->where('status', 'published')
            ->latest()
            ->get();

        $count = $reviews->count();
        $avg = $count > 0 ? round((float) $reviews->avg('rating'), 1) : 0;

        $distribution = [];
        for ($star = 5; $star >= 1; $star--) {
            $distribution[(string) $star] = $reviews->where('rating', $star)->count();
        }

        return $this->successResponse([
            'summary' => [
                'average_rating' => $avg,
                'reviews_count' => $count,
                'distribution' => $distribution,
            ],
            'reviews' => $reviews->map(fn (ProductReview $rev) => [
                'id' => $rev->id,
                'rating' => $rev->rating,
                'comment' => $rev->comment,
                'images' => $rev->images_json ?? [],
                'buyer_name' => $rev->buyer?->name ?? 'Pembeli BeliIn',
                'variant_name' => $rev->orderItem?->variant_name_snapshot,
                'seller_reply' => $rev->seller_reply,
                'seller_replied_at' => $rev->seller_replied_at?->toISOString(),
                'created_at' => $rev->created_at?->toISOString(),
            ]),
        ], 'Product reviews retrieved');
    }

    public function uploadMedia(Request $request): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ]);

        $path = Storage::disk('public')->putFile('reviews', $request->file('image'));

        return $this->successResponse([
            'path' => $path,
            'url' => '/api/v1/media/'.$path,
        ], 'Review image uploaded successfully', 201);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_item_id' => ['required', 'integer', 'exists:order_items,id'],
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1500'],
            'images' => ['nullable', 'array', 'max:3'],
            'images.*' => ['string', 'max:255'],
        ]);

        $orderItem = OrderItem::with(['sellerOrder.order', 'sellerOrder.store'])
            ->findOrFail($validated['order_item_id']);

        $sellerOrder = $orderItem->sellerOrder;
        $order = $sellerOrder?->order;

        if (! $order || $order->buyer_id !== $request->user()->id) {
            return $this->errorResponse('Item pesanan tidak ditemukan pada akun Anda.', 403, null, 'FORBIDDEN');
        }

        $canReview = in_array($sellerOrder->seller_status, ['delivered', 'completed'], true)
            || ($order->order_status === 'completed' && ! in_array($sellerOrder->seller_status, ['cancelled', 'refunded'], true));

        if (! $canReview) {
            return $this->errorResponse(
                'Ulasan hanya dapat dikirim setelah pesanan diterima (status Terkirim / Selesai).',
                422,
                null,
                'ORDER_NOT_DELIVERED'
            );
        }

        $exists = ProductReview::where('buyer_id', $request->user()->id)
            ->where('order_item_id', $orderItem->id)
            ->exists();

        if ($exists) {
            return $this->errorResponse('Anda sudah memberikan ulasan untuk item ini.', 422, null, 'ALREADY_REVIEWED');
        }

        $review = DB::transaction(function () use ($request, $orderItem, $sellerOrder, $validated) {
            $rev = ProductReview::create([
                'product_id' => $orderItem->product_id,
                'store_id' => $sellerOrder->store_id,
                'order_item_id' => $orderItem->id,
                'buyer_id' => $request->user()->id,
                'rating' => (int) $validated['rating'],
                'comment' => isset($validated['comment']) ? trim($validated['comment']) : null,
                'images_json' => $validated['images'] ?? [],
                'status' => 'published',
            ]);

            if ($sellerOrder->store) {
                $avgStore = ProductReview::where('store_id', $sellerOrder->store_id)
                    ->where('status', 'published')
                    ->avg('rating');
                $sellerOrder->store->update([
                    'rating_summary' => $avgStore ? round((float) $avgStore, 2) : 0,
                ]);
            }

            return $rev;
        });

        return $this->successResponse([
            'id' => $review->id,
            'product_id' => $review->product_id,
            'rating' => $review->rating,
            'comment' => $review->comment,
            'images' => $review->images_json ?? [],
            'created_at' => $review->created_at?->toISOString(),
        ], 'Ulasan produk berhasil dikirim', 201);
    }

    public function sellerIndex(Request $request): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller || ! $seller->store) {
            return $this->errorResponse('Toko tidak ditemukan untuk akun ini', 404);
        }

        $reviews = ProductReview::with(['product:id,name,slug', 'buyer:id,name', 'orderItem:id,variant_name_snapshot'])
            ->where('store_id', $seller->store->id)
            ->latest()
            ->get();

        return $this->successResponse([
            'summary' => [
                'average_rating' => $reviews->count() > 0 ? round((float) $reviews->avg('rating'), 1) : 0,
                'total_reviews' => $reviews->count(),
                'unreplied_count' => $reviews->whereNull('seller_reply')->count(),
            ],
            'reviews' => $reviews->map(fn (ProductReview $rev) => [
                'id' => $rev->id,
                'product_id' => $rev->product_id,
                'product_name' => $rev->product?->name ?? 'Produk',
                'product_slug' => $rev->product?->slug,
                'variant_name' => $rev->orderItem?->variant_name_snapshot,
                'buyer_name' => $rev->buyer?->name ?? 'Pembeli',
                'rating' => $rev->rating,
                'comment' => $rev->comment,
                'images' => $rev->images_json ?? [],
                'seller_reply' => $rev->seller_reply,
                'seller_replied_at' => $rev->seller_replied_at?->toISOString(),
                'created_at' => $rev->created_at?->toISOString(),
            ]),
        ], 'Store reviews retrieved');
    }

    public function sellerReply(Request $request, int $id): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller || ! $seller->store) {
            return $this->errorResponse('Toko tidak ditemukan untuk akun ini', 404);
        }

        $validated = $request->validate([
            'reply' => ['required', 'string', 'max:1000'],
        ]);

        $review = ProductReview::where('store_id', $seller->store->id)->findOrFail($id);
        $review->update([
            'seller_reply' => trim($validated['reply']),
            'seller_replied_at' => now(),
        ]);

        return $this->successResponse([
            'id' => $review->id,
            'seller_reply' => $review->seller_reply,
            'seller_replied_at' => $review->seller_replied_at?->toISOString(),
        ], 'Balasan ulasan berhasil disimpan');
    }
}
