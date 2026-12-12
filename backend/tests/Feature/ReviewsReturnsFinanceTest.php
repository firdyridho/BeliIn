<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\OrderItem;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Payment\Models\Payment;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ReviewsReturnsFinanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_buyer_review_return_seller_response_and_finance_refund_ledger(): void
    {
        Storage::fake('public');

        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $sellerRole = Role::create(['name' => 'Seller', 'slug' => 'seller']);
        $financeRole = Role::create(['name' => 'Finance', 'slug' => 'finance']);
        $moderatorRole = Role::create(['name' => 'Moderator', 'slug' => 'moderator']);

        $buyer = User::factory()->create(['name' => 'Budi Buyer']);
        $buyer->roles()->attach($buyerRole->id);

        $sellerUser = User::factory()->create(['name' => 'Sari Seller']);
        $sellerUser->roles()->attach($sellerRole->id);

        $financeUser = User::factory()->create(['name' => 'Siti Finance']);
        $financeUser->roles()->attach($financeRole->id);

        $moderatorUser = User::factory()->create(['name' => 'Agus Moderator']);
        $moderatorUser->roles()->attach($moderatorRole->id);

        $seller = Seller::create([
            'user_id' => $sellerUser->id,
            'status' => 'verified',
            'verified_at' => now(),
        ]);
        $store = Store::create([
            'seller_id' => $seller->id,
            'name' => 'Toko Audio Nusantara',
            'slug' => 'toko-audio-nusantara',
            'status' => 'active',
        ]);
        $category = Category::create(['name' => 'Audio', 'slug' => 'audio', 'status' => 'active']);
        $product = Product::create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => 'Headphone Studio Pro',
            'slug' => 'headphone-studio-pro',
            'condition' => 'new',
            'status' => 'published',
        ]);
        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'HSP-BLK-01',
            'variant_name' => 'Hitam Matte',
            'price_amount' => 450000,
            'status' => 'active',
        ]);

        $order = Order::create([
            'order_number' => 'ORD-REV-001',
            'buyer_id' => $buyer->id,
            'shipping_address_snapshot_json' => ['recipient_name' => 'Budi', 'city' => 'Jakarta'],
            'subtotal_amount' => 450000,
            'shipping_amount' => 15000,
            'service_fee_amount' => 1000,
            'total_amount' => 466000,
            'order_status' => 'processing',
        ]);

        Payment::create([
            'order_id' => $order->id,
            'provider' => 'simulated',
            'provider_payment_id' => 'PAY-REV-001',
            'payment_method' => 'qris',
            'amount' => 466000,
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        $sellerOrder = SellerOrder::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-REV-001',
            'subtotal_amount' => 450000,
            'shipping_amount' => 15000,
            'seller_status' => 'accepted',
        ]);

        $orderItem = OrderItem::create([
            'seller_order_id' => $sellerOrder->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'product_name_snapshot' => 'Headphone Studio Pro',
            'variant_name_snapshot' => 'Hitam Matte',
            'sku_snapshot' => 'HSP-BLK-01',
            'unit_price_amount' => 450000,
            'quantity' => 1,
            'line_total_amount' => 450000,
        ]);

        // 1. Cannot review or return before delivery
        $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/reviews', [
                'order_item_id' => $orderItem->id,
                'rating' => 5,
                'comment' => 'Mantap',
            ])
            ->assertStatus(422);

        $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/returns', [
                'seller_order_id' => $sellerOrder->id,
                'reason_code' => 'damaged',
                'reason_detail' => 'Barang rusak saat dibuka dari kemasan',
            ])
            ->assertStatus(422);

        // Transition to delivered
        $sellerOrder->update(['seller_status' => 'delivered']);
        $order->update(['order_status' => 'completed']);

        // 2. Upload review image and submit review
        $uploadRes = $this->actingAs($buyer, 'sanctum')
            ->post('/api/v1/reviews/media/upload', [
                'image' => UploadedFile::fake()->image('review.jpg'),
            ]);
        $uploadRes->assertStatus(201);
        $reviewImagePath = $uploadRes->json('data.path');

        $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/reviews', [
                'order_item_id' => $orderItem->id,
                'rating' => 4,
                'comment' => 'Suara jernih, cuma box penyok sedikit',
                'images' => [$reviewImagePath],
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.rating', 4);

        // Duplicate review rejected
        $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/reviews', [
                'order_item_id' => $orderItem->id,
                'rating' => 5,
                'comment' => 'Ulasan kedua',
            ])
            ->assertStatus(422);

        // Public product reviews & detail include rating
        $this->getJson('/api/v1/products/headphone-studio-pro/reviews')
            ->assertStatus(200)
            ->assertJsonPath('data.summary.average_rating', 4)
            ->assertJsonPath('data.summary.reviews_count', 1);

        $this->assertEquals(4.0, $store->fresh()->rating_summary);

        // 3. Seller replies to review
        $reviewId = $this->actingAs($sellerUser, 'sanctum')
            ->getJson('/api/v1/seller/reviews')
            ->assertStatus(200)
            ->json('data.reviews.0.id');

        $this->actingAs($sellerUser, 'sanctum')
            ->postJson("/api/v1/seller/reviews/{$reviewId}/reply", [
                'reply' => 'Terima kasih ulasannya kak, kami tingkatkan packing bubble wrap-nya.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.seller_reply', 'Terima kasih ulasannya kak, kami tingkatkan packing bubble wrap-nya.');

        // 4. Buyer submits return request with evidence photo
        $evidenceRes = $this->actingAs($buyer, 'sanctum')
            ->post('/api/v1/returns/media/upload', [
                'image' => UploadedFile::fake()->image('damage.jpg'),
            ]);
        $evidenceRes->assertStatus(201);

        $returnId = $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/returns', [
                'seller_order_id' => $sellerOrder->id,
                'reason_code' => 'damaged',
                'reason_detail' => 'Kabel sebelah kiri putus-putus saat dipakai.',
                'evidence_image' => $evidenceRes->json('data.path'),
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'requested')
            ->assertJsonPath('data.refund_amount', 450000)
            ->json('data.id');

        // 5a. Seller cannot bypass Moderator verification
        $this->actingAs($sellerUser, 'sanctum')
            ->postJson("/api/v1/seller/returns/{$returnId}/respond", [
                'decision' => 'approve',
                'seller_note' => 'Bypass test',
            ])
            ->assertStatus(422);

        // 5b. Moderator verifies return meets platform & product standard first
        $this->actingAs($moderatorUser, 'sanctum')
            ->postJson("/api/v1/moderation/disputes/{$returnId}/verify", [
                'decision' => 'approve',
                'moderator_note' => 'Bukti foto kerusakan sesuai standar retur aplikasi & produk.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'moderator_approved');

        // 5c. Seller approves return after Moderator passed it
        $this->actingAs($sellerUser, 'sanctum')
            ->postJson("/api/v1/seller/returns/{$returnId}/respond", [
                'decision' => 'approve',
                'seller_note' => 'Silakan diproses refund penuh oleh tim Finance.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'seller_approved');

        // 6. Buyer & Seller blocked from Finance dashboard
        $this->actingAs($buyer, 'sanctum')
            ->getJson('/api/v1/finance/overview')
            ->assertStatus(403);

        $this->actingAs($sellerUser, 'sanctum')
            ->getJson('/api/v1/finance/overview')
            ->assertStatus(403);

        // 7. Finance inspects overview & resolves refund into ledger
        $this->actingAs($financeUser, 'sanctum')
            ->getJson('/api/v1/finance/overview')
            ->assertStatus(200)
            ->assertJsonPath('data.summary.pending_returns_count', 1);

        $this->actingAs($financeUser, 'sanctum')
            ->postJson("/api/v1/finance/returns/{$returnId}/resolve", [
                'action' => 'refund',
                'finance_note' => 'Dana refund ditransfer ke saldo pembeli.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'refunded');

        $this->assertEquals('refunded', $sellerOrder->fresh()->seller_status);
        $this->assertEquals('refunded', $order->payment->fresh()->status);

        $ledger = FinancialLedgerEntry::where('entry_type', 'refund')
            ->where('seller_order_id', $sellerOrder->id)
            ->first();
        $this->assertNotNull($ledger);
        $this->assertEquals('debit', $ledger->direction);
        $this->assertEquals(450000, $ledger->amount);
    }
}
