<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Auth\Models\UserAddress;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use App\Modules\Shipping\Models\ShippingProvider;
use App\Modules\Shipping\Models\ShippingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CompleteOrderLogisticsRatingFlowTest extends TestCase
{
    use RefreshDatabase;

    private function seedMarketplace(): array
    {
        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $sellerRole = Role::create(['name' => 'Seller', 'slug' => 'seller']);
        $operatorRole = Role::create(['name' => 'AnterIn Operator', 'slug' => 'anterin_operator']);
        $courierRole = Role::create(['name' => 'Courier', 'slug' => 'courier']);
        $financeRole = Role::create(['name' => 'Finance', 'slug' => 'finance']);

        $buyer = User::factory()->create(['name' => 'Budi Buyer']);
        $buyer->roles()->attach($buyerRole->id);

        $sellerUser = User::factory()->create(['name' => 'Toko Seller']);
        $sellerUser->roles()->attach($sellerRole->id);

        $operator = User::factory()->create(['name' => 'Dimas Operator']);
        $operator->roles()->attach($operatorRole->id);

        $courier = User::factory()->create(['name' => 'Bambang Kurir']);
        $courier->roles()->attach($courierRole->id);

        $finance = User::factory()->create(['name' => 'Siti Finance']);
        $finance->roles()->attach($financeRole->id);

        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        $store = Store::create([
            'seller_id' => $seller->id,
            'name' => 'Toko Jakarta Pusat',
            'slug' => 'toko-jakarta-pusat',
            'city' => 'Jakarta Pusat',
            'province' => 'DKI Jakarta',
            'latitude' => -6.1862,
            'longitude' => 106.8341,
            'status' => 'active',
        ]);

        $category = Category::create(['name' => 'Elektronik', 'slug' => 'elektronik', 'status' => 'active']);
        $product = Product::create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => 'Keyboard Mekanikal',
            'slug' => 'keyboard-mekanikal',
            'weight_gram' => 1200,
            'status' => 'published',
        ]);
        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'KB-01',
            'variant_name' => 'Blue Switch',
            'price_amount' => 350000,
            'status' => 'active',
        ]);
        Inventory::create([
            'product_variant_id' => $variant->id,
            'available_quantity' => 10,
            'reserved_quantity' => 0,
            'sold_quantity' => 0,
        ]);

        $anterin = ShippingProvider::create(['code' => 'anterin', 'name' => 'AnterIn Express', 'provider_type' => 'internal', 'is_active' => true]);
        $regService = ShippingService::create([
            'shipping_provider_id' => $anterin->id,
            'service_code' => 'reg',
            'service_name' => 'AnterIn Regular',
            'estimated_min_days' => 1,
            'estimated_max_days' => 2,
            'is_active' => true,
        ]);

        return compact('buyer', 'sellerUser', 'operator', 'courier', 'finance', 'seller', 'store', 'product', 'variant', 'regService');
    }

    public function test_full_checkout_seller_operator_courier_gps_to_buyer_rating_flow(): void
    {
        $m = $this->seedMarketplace();

        $address = UserAddress::create([
            'user_id' => $m['buyer']->id,
            'recipient_name' => 'Budi Buyer',
            'phone' => '081234567890',
            'address_line' => 'Jl. Braga No. 10',
            'province' => 'Jawa Barat',
            'city' => 'Bandung',
            'district' => 'Sumur Bandung',
            'postal_code' => '40111',
            'latitude' => -6.9175,
            'longitude' => 107.6191,
            'is_default' => true,
        ]);

        // 1. Dynamic distance-based rate: Jakarta Pusat -> Bandung (~120km) must cost more than Jakarta Pusat -> Jakarta Selatan
        $nearRes = $this->getJson("/api/v1/shipping/rates?store_id={$m['store']->id}&destination_city=Jakarta%20Selatan&weight_gram=1200")
            ->assertStatus(200);
        $farRes = $this->getJson("/api/v1/shipping/rates?store_id={$m['store']->id}&destination_city=Bandung&destination_lat=-6.9175&destination_lng=107.6191&weight_gram=1200")
            ->assertStatus(200);

        $nearRate = $nearRes->json('data.0.rate');
        $farRate = $farRes->json('data.0.rate');
        $this->assertGreaterThan($nearRate, $farRate);
        $this->assertGreaterThan(80, $farRes->json('data.0.distance_km'));

        // 2. Buyer adds to cart & checks out
        $this->actingAs($m['buyer'], 'sanctum')->postJson('/api/v1/cart/items', [
            'variant_id' => $m['variant']->id,
            'quantity' => 1,
        ])->assertStatus(200);

        $checkout = $this->actingAs($m['buyer'], 'sanctum')->postJson('/api/v1/checkout', [
            'address_id' => $address->id,
            'store_shipping' => [[
                'store_id' => $m['store']->id,
                'shipping_service_code' => 'reg',
                'shipping_amount' => $farRate,
            ]],
        ])->assertStatus(201);

        $orderId = $checkout->json('data.order.id');
        $sellerOrderId = $checkout->json('data.seller_orders.0.id');
        $paymentRef = $checkout->json('data.payment.payment_reference');

        // 3. Buyer simulates payment
        $this->actingAs($m['buyer'], 'sanctum')
            ->postJson("/api/v1/payments/{$paymentRef}/simulate-pay")
            ->assertStatus(200);

        // 4. Seller views orders (must succeed with 200 and show buyer destination)
        $this->actingAs($m['sellerUser'], 'sanctum')
            ->getJson('/api/v1/seller/orders')
            ->assertStatus(200)
            ->assertJsonPath('data.0.shipping_address.city', 'Bandung');

        // Seller packs & ships
        $this->actingAs($m['sellerUser'], 'sanctum')
            ->putJson("/api/v1/seller/orders/{$sellerOrderId}/status", ['status' => 'processing'])
            ->assertStatus(200);

        $shipRes = $this->actingAs($m['sellerUser'], 'sanctum')
            ->postJson("/api/v1/seller/orders/{$sellerOrderId}/ship", [
                'shipping_service_id' => $m['regService']->id,
            ])
            ->assertStatus(201);

        $shipmentId = $shipRes->json('data.shipment.id');
        $trackingNumber = $shipRes->json('data.shipment.tracking_number');

        // CRITICAL CHECK: Buyer GET /orders and GET /orders/{id} MUST NOT crash with RelationNotFoundException!
        $this->actingAs($m['buyer'], 'sanctum')
            ->getJson('/api/v1/orders')
            ->assertStatus(200)
            ->assertJsonPath('data.0.seller_orders.0.shipment.tracking_number', $trackingNumber);

        $this->actingAs($m['buyer'], 'sanctum')
            ->getJson("/api/v1/orders/{$orderId}")
            ->assertStatus(200)
            ->assertJsonPath('data.seller_orders.0.shipment.origin.city', 'Jakarta Pusat');

        // 5. Operator assigns courier
        $this->actingAs($m['operator'], 'sanctum')
            ->postJson("/api/v1/logistics/shipments/{$shipmentId}/assign", [
                'courier_id' => $m['courier']->id,
            ])
            ->assertStatus(200);

        // 6. Courier updates status with live GPS coordinates and completes delivery
        $this->actingAs($m['courier'], 'sanctum')
            ->postJson("/api/v1/logistics/shipments/{$shipmentId}/events", [
                'event_code' => 'PICKED_UP',
                'location' => 'Jakarta Pusat',
                'description' => 'Paket dijemput kurir',
                'courier_lat' => -6.2100,
                'courier_lng' => 106.8500,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.courier_lat', -6.21);

        $this->actingAs($m['courier'], 'sanctum')
            ->postJson("/api/v1/logistics/shipments/{$shipmentId}/events", [
                'event_code' => 'DELIVERED',
                'location' => 'Sumur Bandung, Bandung',
                'description' => 'Paket diterima langsung oleh Budi',
                'delivery_proof_note' => 'Diterima Budi',
                'courier_lat' => -6.9175,
                'courier_lng' => 107.6191,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'delivered');

        // 7. Buyer fetches order detail, sees status 'completed', and submits rating + comment
        $orderDetail = $this->actingAs($m['buyer'], 'sanctum')
            ->getJson("/api/v1/orders/{$orderId}")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.seller_orders.0.status', 'delivered');

        $orderItemId = $orderDetail->json('data.seller_orders.0.items.0.id');

        $this->actingAs($m['buyer'], 'sanctum')
            ->postJson('/api/v1/reviews', [
                'order_item_id' => $orderItemId,
                'rating' => 5,
                'comment' => 'Pengiriman cepat dan aman sampai Bandung!',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.rating', 5);
    }

    public function test_operator_walk_in_shipment_and_tariff_proposal_approved_by_finance(): void
    {
        $m = $this->seedMarketplace();

        // 1. Operator creates walk-in counter shipment (non-BeliIn customer)
        $walkInRes = $this->actingAs($m['operator'], 'sanctum')
            ->postJson('/api/v1/logistics/walk-in-shipments', [
                'shipping_service_id' => $m['regService']->id,
                'sender_name' => 'Pak Joko',
                'sender_phone' => '081111222233',
                'sender_city' => 'Jakarta Selatan',
                'sender_address' => 'Jl. Kemang Raya No. 5',
                'sender_lat' => -6.2615,
                'sender_lng' => 106.8106,
                'recipient_name' => 'Ibu Rina',
                'recipient_phone' => '082233445566',
                'recipient_city' => 'Bandung',
                'recipient_address' => 'Jl. Dago No. 88',
                'recipient_lat' => -6.8850,
                'recipient_lng' => 107.6130,
                'weight_gram' => 2000,
                'package_notes' => 'Dokumen penting',
                'is_paid' => true,
                'courier_id' => $m['courier']->id,
            ]);

        $walkInRes->assertStatus(201)
            ->assertJsonPath('data.shipment_type', 'walk_in');

        $trackingNumber = $walkInRes->json('data.tracking_number');
        $shippingCost = $walkInRes->json('data.shipping_cost');
        $this->assertGreaterThan(10000, $shippingCost);

        // Recorded in Finance ledger
        $this->assertDatabaseHas('financial_ledger_entries', [
            'entry_type' => 'walk_in_shipping',
            'direction' => 'credit',
            'amount' => $shippingCost,
        ]);

        // Public tracking works for walk-in shipment
        $this->getJson("/api/v1/shipments/track/{$trackingNumber}")
            ->assertStatus(200)
            ->assertJsonPath('data.shipment_type', 'walk_in');

        // 2. Operator proposes tariff change (must NOT apply before Finance approves)
        $proposalRes = $this->actingAs($m['operator'], 'sanctum')
            ->postJson('/api/v1/logistics/tariff-proposals', [
                'service_code' => 'reg',
                'base_fee' => 12000,
                'per_km_rate' => 700,
                'per_kg_rate' => 3500,
                'min_fee' => 12000,
                'reason' => 'Penyesuaian BBM akhir tahun',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'pending');

        $proposalId = $proposalRes->json('data.id');

        // Operator CANNOT approve own proposal (403)
        $this->actingAs($m['operator'], 'sanctum')
            ->postJson("/api/v1/finance/anterin-tariffs/{$proposalId}/approve")
            ->assertStatus(403);

        // Rate before Finance approval still uses default base (not 12000)
        $beforeRate = $this->getJson('/api/v1/shipping/rates?origin_city=Jakarta%20Selatan&destination_city=Jakarta%20Selatan&weight_gram=1000')
            ->json('data.0.rate');
        $this->assertNotSame(12000, $beforeRate);

        // Finance approves tariff proposal
        $this->actingAs($m['finance'], 'sanctum')
            ->postJson("/api/v1/finance/anterin-tariffs/{$proposalId}/approve", [
                'review_note' => 'Disetujui sesuai margin operasional.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'approved');

        // New rate now takes effect immediately
        $afterRate = $this->getJson('/api/v1/shipping/rates?origin_city=Jakarta%20Selatan&destination_city=Jakarta%20Selatan&weight_gram=1000')
            ->json('data.0.rate');
        $this->assertGreaterThanOrEqual(12000, $afterRate);
    }
}
