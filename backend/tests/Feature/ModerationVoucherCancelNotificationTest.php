<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Auth\Models\UserAddress;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductReview;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Order\Models\Cart;
use App\Modules\Order\Models\CartItem;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\ReturnRequest;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Order\Models\Voucher;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ModerationVoucherCancelNotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_moderation_voucher_checkout_order_cancel_and_notifications(): void
    {
        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $sellerRole = Role::create(['name' => 'Seller', 'slug' => 'seller']);
        $moderatorRole = Role::create(['name' => 'Moderator', 'slug' => 'moderator']);
        $adminRole = Role::create(['name' => 'Administrator', 'slug' => 'admin']);

        $buyer = User::factory()->create();
        $buyer->roles()->attach($buyerRole->id);

        $sellerUser = User::factory()->create();
        $sellerUser->roles()->attach($sellerRole->id);

        $moderator = User::factory()->create();
        $moderator->roles()->attach($moderatorRole->id);

        $admin = User::factory()->create();
        $admin->roles()->attach($adminRole->id);

        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        $store = Store::create(['seller_id' => $seller->id, 'name' => 'Toko Lengkap', 'slug' => 'toko-lengkap', 'status' => 'active']);
        $cat = Category::create(['name' => 'Elektronik', 'slug' => 'elektronik', 'status' => 'active']);
        $product = Product::create([
            'store_id' => $store->id,
            'category_id' => $cat->id,
            'name' => 'Keyboard Mekanikal',
            'slug' => 'keyboard-mekanikal',
            'condition' => 'new',
            'status' => 'published',
        ]);
        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'KBD-01',
            'variant_name' => 'Red Switch',
            'price_amount' => 200000,
            'status' => 'active',
        ]);
        $inventory = Inventory::create([
            'product_variant_id' => $variant->id,
            'available_quantity' => 10,
            'reserved_quantity' => 0,
            'sold_quantity' => 0,
        ]);

        $address = UserAddress::create([
            'user_id' => $buyer->id,
            'recipient_name' => 'Budi',
            'phone' => '081234567890',
            'address_line' => 'Jl. Merdeka 1',
            'province' => 'DKI Jakarta',
            'city' => 'Jakarta Selatan',
            'district' => 'Setiabudi',
            'postal_code' => '12950',
            'is_default' => true,
        ]);

        // 1. Admin creates voucher and Buyer applies it during checkout
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/admin/vouchers', [
                'code' => 'HEMAT20',
                'title' => 'Potongan Rp 20.000',
                'discount_type' => 'fixed',
                'discount_value' => 20000,
                'min_subtotal' => 100000,
            ])
            ->assertStatus(201);

        $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/vouchers/validate', [
                'code' => 'hemat20',
                'subtotal' => 200000,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.discount_amount', 20000);

        $cart = Cart::create(['user_id' => $buyer->id]);
        CartItem::create([
            'cart_id' => $cart->id,
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ]);

        $checkoutRes = $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/checkout', [
                'address_id' => $address->id,
                'voucher_code' => 'HEMAT20',
                'store_shipping' => [
                    [
                        'store_id' => $store->id,
                        'shipping_service_code' => 'ANTERIN_REG',
                        'shipping_amount' => 15000,
                    ],
                ],
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.order.discount_amount', 20000)
            ->assertJsonPath('data.order.total_amount', 396000); // 400000 - 20000 + 15000 + 1000

        $orderId = $checkoutRes->json('data.order.id');
        $this->assertEquals(8, $inventory->fresh()->available_quantity);
        $this->assertEquals(2, $inventory->fresh()->reserved_quantity);
        $this->assertEquals(1, Voucher::where('code', 'HEMAT20')->first()->used_count);

        // 2. Notification created for checkout and buyer can mark all read
        $notifRes = $this->actingAs($buyer, 'sanctum')
            ->getJson('/api/v1/notifications')
            ->assertStatus(200);
        $this->assertGreaterThanOrEqual(1, $notifRes->json('data.unread_count'));

        $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/notifications/read-all')
            ->assertStatus(200);

        $this->actingAs($buyer, 'sanctum')
            ->getJson('/api/v1/notifications')
            ->assertJsonPath('data.unread_count', 0);

        // 3. Buyer cancels unpaid order -> reserved stock released
        $this->actingAs($buyer, 'sanctum')
            ->postJson("/api/v1/orders/{$orderId}/cancel")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'cancelled');

        $this->assertEquals(10, $inventory->fresh()->available_quantity);
        $this->assertEquals(0, $inventory->fresh()->reserved_quantity);

        // Cannot cancel twice
        $this->actingAs($buyer, 'sanctum')
            ->postJson("/api/v1/orders/{$orderId}/cancel")
            ->assertStatus(422);

        // 4. Moderation panel tests (buyer blocked, moderator succeeds)
        $this->actingAs($buyer, 'sanctum')
            ->getJson('/api/v1/moderation/overview')
            ->assertStatus(403);

        $this->actingAs($moderator, 'sanctum')
            ->patchJson("/api/v1/moderation/products/{$product->id}/status", [
                'status' => 'archived',
                'reason' => 'Pelanggaran deskripsi produk.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'archived');

        $review = ProductReview::create([
            'product_id' => $product->id,
            'store_id' => $store->id,
            'buyer_id' => $buyer->id,
            'rating' => 1,
            'comment' => 'Spam link',
            'status' => 'published',
        ]);

        $this->actingAs($moderator, 'sanctum')
            ->patchJson("/api/v1/moderation/reviews/{$review->id}/status", [
                'status' => 'hidden',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'hidden');

        $orderObj = Order::find($orderId);
        $sellerOrder = SellerOrder::where('order_id', $orderObj->id)->first();
        $ret = ReturnRequest::create([
            'return_number' => 'RET-MOD-001',
            'order_id' => $orderObj->id,
            'seller_order_id' => $sellerOrder->id,
            'buyer_id' => $buyer->id,
            'store_id' => $store->id,
            'reason_code' => 'damaged',
            'reason_detail' => 'Barang pecah dan seller menolak klaim',
            'refund_amount' => 200000,
            'status' => 'seller_rejected',
        ]);

        $this->actingAs($moderator, 'sanctum')
            ->postJson("/api/v1/moderation/disputes/{$ret->id}/escalate", [
                'decision' => 'escalate_refund',
                'moderator_note' => 'Bukti unboxing valid, eskalasi ke Finance.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'seller_approved');
    }
}
