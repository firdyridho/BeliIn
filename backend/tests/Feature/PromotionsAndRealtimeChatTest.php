<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Auth\Models\UserAddress;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PromotionsAndRealtimeChatTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_events_banners_seller_ads_and_discounted_checkout_flow(): void
    {
        $adminRole = Role::create(['name' => 'Admin', 'slug' => 'admin']);
        $sellerRole = Role::create(['name' => 'Seller', 'slug' => 'seller']);
        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);

        $admin = User::factory()->create();
        $admin->roles()->attach($adminRole->id);

        $sellerUser = User::factory()->create();
        $sellerUser->roles()->attach($sellerRole->id);
        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        $store = Store::create([
            'seller_id' => $seller->id,
            'name' => 'Toko Promo Hebat',
            'slug' => 'toko-promo-hebat',
            'city' => 'Jakarta Selatan',
            'status' => 'active',
        ]);

        $category = Category::create(['name' => 'Elektronik', 'slug' => 'elektronik', 'status' => 'active']);
        $product = Product::create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => 'Headphone Studio Pro',
            'slug' => 'headphone-studio-pro',
            'weight_gram' => 400,
            'status' => 'published',
        ]);
        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'SKU-HP-01',
            'variant_name' => 'Hitam',
            'price_amount' => 200000,
            'status' => 'active',
        ]);
        Inventory::create([
            'product_variant_id' => $variant->id,
            'available_quantity' => 10,
            'reserved_quantity' => 0,
            'sold_quantity' => 0,
        ]);

        // Admin creates banner + featured event with timer
        $this->actingAs($admin, 'sanctum')->postJson('/api/v1/admin/banners', [
            'title' => 'Mega Sale BeliIn',
            'placement' => 'hero_main',
            'cta_url' => '/catalog',
        ])->assertStatus(201);

        $this->actingAs($admin, 'sanctum')->postJson('/api/v1/admin/events', [
            'title' => 'Flash Deal Akhir Tahun',
            'discount_percent' => 30,
            'ends_at' => now()->addDays(2)->toISOString(),
            'is_featured' => true,
        ])->assertStatus(201);

        // Seller applies 25% discount and posts an ad
        $this->actingAs($sellerUser, 'sanctum')->patchJson("/api/v1/seller/products/{$product->id}/discount", [
            'discount_percent' => 25,
            'discount_ends_at' => now()->addDays(3)->toISOString(),
        ])->assertStatus(200)
            ->assertJsonPath('data.discount_percent', 25)
            ->assertJsonPath('data.min_price', 150000)
            ->assertJsonPath('data.original_price', 200000);

        $this->actingAs($sellerUser, 'sanctum')->postJson('/api/v1/seller/ads', [
            'title' => 'Promo Headphone 25% OFF',
            'product_id' => $product->id,
            'placement' => 'featured_product',
        ])->assertStatus(201);

        // Public home showcase returns banner, featured event, discounted & promoted products
        $this->getJson('/api/v1/promotions/home')
            ->assertStatus(200)
            ->assertJsonPath('data.featured_event.title', 'Flash Deal Akhir Tahun')
            ->assertJsonPath('data.hero_banners.0.title', 'Mega Sale BeliIn')
            ->assertJsonPath('data.discounted_products.0.min_price', 150000)
            ->assertJsonPath('data.promoted_products.0.id', $product->id);

        // Public catalog ?promo=flash returns discounted/promo products
        $this->getJson('/api/v1/products?promo=flash')
            ->assertStatus(200)
            ->assertJsonPath('data.0.id', $product->id)
            ->assertJsonPath('data.0.discount_percent', 25);

        // Buyer checks out discounted item -> subtotal is 150000 (not 200000)
        $buyer = User::factory()->create();
        $buyer->roles()->attach($buyerRole->id);
        $address = UserAddress::create([
            'user_id' => $buyer->id,
            'recipient_name' => 'Andi Pembeli',
            'phone' => '08123456789',
            'address_line' => 'Jl. Sudirman No. 1',
            'province' => 'DKI Jakarta',
            'city' => 'Jakarta Pusat',
            'district' => 'Tanah Abang',
            'postal_code' => '10220',
            'is_default' => true,
        ]);

        $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/cart/items', [
            'variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertStatus(200);

        $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/checkout', [
            'address_id' => $address->id,
            'payment_method' => 'cod',
            'store_shipping' => [[
                'store_id' => $store->id,
                'shipping_service_code' => 'anterin:reg',
                'shipping_amount' => 15000,
            ]],
        ])->assertStatus(201)
            ->assertJsonPath('data.order.subtotal_amount', 150000);
    }

    public function test_realtime_chat_ticks_sent_delivered_read_typing_and_help_center_moderator(): void
    {
        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $sellerRole = Role::create(['name' => 'Seller', 'slug' => 'seller']);
        $modRole = Role::create(['name' => 'Moderator', 'slug' => 'moderator']);

        $buyer = User::factory()->create(['name' => 'Buyer Satu']);
        $buyer->roles()->attach($buyerRole->id);

        $sellerUser = User::factory()->create(['name' => 'Seller Satu']);
        $sellerUser->roles()->attach($sellerRole->id);
        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        $store = Store::create([
            'seller_id' => $seller->id,
            'name' => 'Toko Chat',
            'slug' => 'toko-chat',
            'status' => 'active',
        ]);

        $moderator = User::factory()->create(['name' => 'Moderator Help']);
        $moderator->roles()->attach($modRole->id);

        // Buyer starts chat with seller
        $convRes = $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/chat/conversations', [
            'conversation_type' => 'buyer_seller',
            'store_id' => $store->id,
        ])->assertStatus(200);
        $convId = $convRes->json('data.id');

        // Seller is offline -> message status is 'sent' (centang 1)
        $msgRes = $this->actingAs($buyer, 'sanctum')->postJson("/api/v1/chat/conversations/{$convId}/messages", [
            'body' => 'Halo kak, barangnya ready?',
        ])->assertStatus(201)
            ->assertJsonPath('data.delivery_status', 'sent');

        // Seller pulses online -> message automatically becomes 'delivered' (centang 2 abu-abu)
        $this->actingAs($sellerUser, 'sanctum')->getJson('/api/v1/realtime/pulse')
            ->assertStatus(200)
            ->assertJsonPath('data.unread_chat_count', 1);

        // Seller starts typing -> buyer sees peer_is_typing = true
        $this->actingAs($sellerUser, 'sanctum')->postJson("/api/v1/chat/conversations/{$convId}/typing", [
            'is_typing' => true,
        ])->assertStatus(200);

        $this->actingAs($buyer, 'sanctum')->getJson("/api/v1/chat/conversations/{$convId}")
            ->assertStatus(200)
            ->assertJsonPath('data.conversation.peer_is_typing', true)
            ->assertJsonPath('data.messages.0.delivery_status', 'delivered');

        // Seller opens conversation -> message becomes 'read' (centang 2 biru!)
        $this->actingAs($sellerUser, 'sanctum')->getJson("/api/v1/chat/conversations/{$convId}")
            ->assertStatus(200)
            ->assertJsonPath('data.messages.0.delivery_status', 'read');

        // Buyer opens Help Center support chat -> Moderator sees & replies
        $supportConv = $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/chat/conversations', [
            'conversation_type' => 'support_moderator',
            'subject' => 'Tanya Retur',
        ])->assertStatus(200);
        $supportId = $supportConv->json('data.id');

        $this->actingAs($buyer, 'sanctum')->postJson("/api/v1/chat/conversations/{$supportId}/messages", [
            'body' => 'Min, cara retur gimana ya?',
        ])->assertStatus(201);

        $this->actingAs($moderator, 'sanctum')->getJson('/api/v1/chat/conversations?scope=moderator')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        $this->actingAs($moderator, 'sanctum')->postJson("/api/v1/chat/conversations/{$supportId}/messages", [
            'body' => 'Silakan ajukan dari Detail Pesanan ya kak.',
        ])->assertStatus(201)
            ->assertJsonPath('data.sender_role', 'moderator');
    }

    public function test_internal_comms_one_way_vs_two_way_and_seller_payout_invoice(): void
    {
        $adminRole = Role::create(['name' => 'Admin', 'slug' => 'admin']);
        $financeRole = Role::create(['name' => 'Finance', 'slug' => 'finance']);
        $sellerRole = Role::create(['name' => 'Seller', 'slug' => 'seller']);
        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);

        $admin = User::factory()->create(['name' => 'Admin Utama']);
        $admin->roles()->attach($adminRole->id);

        $finance = User::factory()->create(['name' => 'Finance Staff']);
        $finance->roles()->attach($financeRole->id);

        $sellerUser = User::factory()->create(['name' => 'Seller Invoice']);
        $sellerUser->roles()->attach($sellerRole->id);
        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        Store::create([
            'seller_id' => $seller->id,
            'name' => 'Toko Invoice Keren',
            'slug' => 'toko-invoice-keren',
            'status' => 'active',
        ]);

        // 1) Admin sends one-way announcement to seller -> seller cannot reply (403)
        $oneWayRes = $this->actingAs($admin, 'sanctum')->postJson('/api/v1/internal-comms/send', [
            'target_role' => 'seller',
            'recipient_user_id' => $sellerUser->id,
            'subject' => 'Pembaruan Kebijakan Komisi',
            'body' => 'Harap diperhatikan mulai bulan depan.',
            'allow_reply' => false,
        ])->assertStatus(201);

        $oneWayId = $oneWayRes->json('data.threads.0.id');
        $this->actingAs($sellerUser, 'sanctum')->postJson("/api/v1/internal-comms/threads/{$oneWayId}/reply", [
            'body' => 'Coba balas pengumuman satu arah',
        ])->assertStatus(403);

        // 2) Finance sends two-way message to seller -> seller can reply (201)
        $twoWayRes = $this->actingAs($finance, 'sanctum')->postJson('/api/v1/internal-comms/send', [
            'target_role' => 'seller',
            'recipient_user_id' => $sellerUser->id,
            'subject' => 'Konfirmasi Rekening Payout',
            'body' => 'Mohon cek rekening Anda.',
            'allow_reply' => true,
        ])->assertStatus(201);

        $twoWayId = $twoWayRes->json('data.threads.0.id');
        $this->actingAs($sellerUser, 'sanctum')->postJson("/api/v1/internal-comms/threads/{$twoWayId}/reply", [
            'body' => 'Sudah kami cek, terima kasih tim Finance.',
        ])->assertStatus(201);

        // 3) Seller cannot send internal message to buyer directly via internal-comms (403)
        $buyer = User::factory()->create();
        $buyer->roles()->attach($buyerRole->id);
        $this->actingAs($sellerUser, 'sanctum')->postJson('/api/v1/internal-comms/send', [
            'target_role' => 'buyer',
            'recipient_user_id' => $buyer->id,
            'subject' => 'Promo',
            'body' => 'Halo',
            'allow_reply' => true,
        ])->assertStatus(403);

        // 4) Seller payout invoice endpoint returns structured invoice data
        $account = \App\Modules\Seller\Models\SellerPayoutAccount::create([
            'seller_id' => $seller->id,
            'account_type' => 'bank',
            'provider_name' => 'BCA',
            'holder_name' => 'Seller Invoice',
            'account_number_last4' => '8899',
            'account_number_masked' => '****8899',
            'is_default' => true,
        ]);
        $payout = \App\Modules\Seller\Models\SellerPayout::create([
            'seller_id' => $seller->id,
            'payout_account_id' => $account->id,
            'reference_number' => 'WD-TEST-001',
            'amount' => 500000,
            'fee_amount' => 5000,
            'net_amount' => 495000,
            'status' => 'completed',
            'processed_at' => now(),
        ]);

        $this->actingAs($sellerUser, 'sanctum')
            ->getJson("/api/v1/seller/payouts/{$payout->id}/invoice")
            ->assertStatus(200)
            ->assertJsonPath('data.reference_number', 'WD-TEST-001')
            ->assertJsonPath('data.net_amount', 495000)
            ->assertJsonPath('data.store.name', 'Toko Invoice Keren');
    }
}
