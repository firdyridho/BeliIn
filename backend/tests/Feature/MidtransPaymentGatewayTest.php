<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Auth\Models\UserAddress;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Payment\Models\Payment;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use App\Modules\Shipping\Models\Shipment;
use App\Modules\Shipping\Models\ShippingProvider;
use App\Modules\Shipping\Models\ShippingService;
use App\Modules\Shipping\Services\ShippingManager;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MidtransPaymentGatewayTest extends TestCase
{
    use RefreshDatabase;

    public function test_midtrans_snap_initiate_and_sha512_webhook_settlement(): void
    {
        config([
            'services.payment.driver' => 'midtrans',
            'services.midtrans.server_key' => 'SB-Mid-server-TESTKEY123',
            'services.midtrans.client_key' => 'SB-Mid-client-TESTKEY123',
            'services.midtrans.is_production' => false,
        ]);

        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $sellerRole = Role::create(['name' => 'Seller', 'slug' => 'seller']);

        $buyer = User::factory()->create(['name' => 'Budi Buyer', 'email' => 'budi@test.com']);
        $buyer->roles()->attach($buyerRole->id);

        $sellerUser = User::factory()->create();
        $sellerUser->roles()->attach($sellerRole->id);
        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        $store = Store::create([
            'seller_id' => $seller->id,
            'name' => 'Toko Midtrans',
            'slug' => 'toko-midtrans',
            'status' => 'active',
        ]);

        $order = Order::create([
            'order_number' => 'ORD-MID-001',
            'buyer_id' => $buyer->id,
            'shipping_address_snapshot_json' => ['city' => 'Jakarta Selatan'],
            'subtotal_amount' => 150000,
            'shipping_amount' => 10000,
            'service_fee_amount' => 1000,
            'total_amount' => 161000,
            'order_status' => 'pending_payment',
        ]);
        SellerOrder::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-MID-001',
            'subtotal_amount' => 150000,
            'shipping_amount' => 10000,
            'seller_status' => 'pending',
        ]);

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-tok-xyz-123',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-tok-xyz-123',
            ], 201),
        ]);

        $initRes = $this->actingAs($buyer, 'sanctum')
            ->postJson("/api/v1/payments/{$order->id}/initiate", ['payment_method' => 'midtrans'])
            ->assertStatus(200)
            ->assertJsonPath('data.provider', 'midtrans')
            ->assertJsonPath('data.snap_token', 'snap-tok-xyz-123');

        $ref = $initRes->json('data.provider_payment_id');

        $this->actingAs($buyer, 'sanctum')
            ->getJson("/api/v1/payments/{$ref}")
            ->assertStatus(200)
            ->assertJsonPath('data.provider', 'midtrans')
            ->assertJsonPath('data.snap_token', 'snap-tok-xyz-123')
            ->assertJsonPath('data.midtrans_client_key', 'SB-Mid-client-TESTKEY123');

        // Invalid signature rejected
        $this->postJson('/api/v1/webhooks/payment/midtrans', [
            'order_id' => $ref,
            'status_code' => '200',
            'gross_amount' => '161000.00',
            'transaction_status' => 'settlement',
            'signature_key' => 'invalid-sig',
        ])->assertStatus(500);

        // Valid SHA-512 webhook settles payment and updates order & ledger
        $sig = hash('sha512', $ref.'200161000.00SB-Mid-server-TESTKEY123');

        $this->postJson('/api/v1/webhooks/payment/midtrans', [
            'order_id' => $ref,
            'transaction_id' => 'mid-txn-999',
            'status_code' => '200',
            'gross_amount' => '161000.00',
            'transaction_status' => 'settlement',
            'fraud_status' => 'accept',
            'signature_key' => $sig,
        ])->assertStatus(200)
            ->assertJsonPath('data.payment_status', 'paid');

        $this->assertEquals('paid', Payment::where('provider_payment_id', $ref)->firstOrFail()->status);
        $this->assertEquals('processing', $order->fresh()->order_status);
        $this->assertEquals('accepted', $order->sellerOrders()->firstOrFail()->seller_status);
        $this->assertDatabaseHas('financial_ledger_entries', [
            'order_id' => $order->id,
            'entry_type' => 'payment_received',
            'amount' => 161000,
        ]);
    }

    public function test_shipping_rates_have_unique_rate_keys_and_realistic_intercity_etd(): void
    {
        $anterin = ShippingProvider::create([
            'code' => 'anterin',
            'name' => 'AnterIn Express',
            'provider_type' => 'internal',
            'is_active' => true,
        ]);
        ShippingService::create([
            'shipping_provider_id' => $anterin->id,
            'service_code' => 'reg',
            'service_name' => 'AnterIn Regular',
            'estimated_min_days' => 1,
            'estimated_max_days' => 2,
            'is_active' => true,
        ]);
        ShippingService::create([
            'shipping_provider_id' => $anterin->id,
            'service_code' => 'sameday',
            'service_name' => 'AnterIn Same Day',
            'estimated_min_days' => 0,
            'estimated_max_days' => 1,
            'is_active' => true,
        ]);

        $jne = ShippingProvider::create([
            'code' => 'jne',
            'name' => 'JNE',
            'provider_type' => 'external',
            'is_active' => true,
        ]);
        ShippingService::create([
            'shipping_provider_id' => $jne->id,
            'service_code' => 'reg',
            'service_name' => 'JNE Reguler',
            'estimated_min_days' => 2,
            'estimated_max_days' => 3,
            'is_active' => true,
        ]);

        $res = $this->getJson('/api/v1/shipping/rates?origin_city=Jakarta+Selatan&destination_city=Bandung&weight_gram=1000')
            ->assertStatus(200);

        $rates = collect($res->json('data'));
        $rateKeys = $rates->pluck('rate_key')->all();

        $this->assertContains('anterin:reg', $rateKeys);
        $this->assertContains('jne:reg', $rateKeys);
        $this->assertSame(count($rateKeys), count(array_unique($rateKeys)));

        $anterinReg = $rates->firstWhere('rate_key', 'anterin:reg');
        $anterinSameDay = $rates->firstWhere('rate_key', 'anterin:sameday');
        $this->assertNotNull($anterinReg['shipping_service_id']);
        $this->assertStringContainsString('hari', $anterinReg['etd']);
        $this->assertStringNotContainsString('0 jam', $anterinSameDay['etd']);
        $this->assertStringContainsString('hari', $anterinSameDay['etd']);
    }

    public function test_cod_checkout_confirms_order_and_settles_on_delivery_and_midtrans_va_sends_enabled_payments(): void
    {
        config([
            'services.payment.driver' => 'midtrans',
            'services.midtrans.server_key' => 'SB-Mid-server-TESTKEY123',
            'services.midtrans.client_key' => 'SB-Mid-client-TESTKEY123',
            'services.midtrans.is_production' => false,
        ]);

        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $sellerRole = Role::create(['name' => 'Seller', 'slug' => 'seller']);
        $courierRole = Role::create(['name' => 'Courier', 'slug' => 'courier']);

        $buyer = User::factory()->create();
        $buyer->roles()->attach($buyerRole->id);
        $address = UserAddress::create([
            'user_id' => $buyer->id,
            'recipient_name' => 'Budi COD',
            'phone' => '08123456789',
            'address_line' => 'Jl. Braga No. 1',
            'province' => 'Jawa Barat',
            'city' => 'Bandung',
            'district' => 'Sumur Bandung',
            'postal_code' => '40111',
            'is_default' => true,
        ]);

        $sellerUser = User::factory()->create();
        $sellerUser->roles()->attach($sellerRole->id);
        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        $store = Store::create([
            'seller_id' => $seller->id,
            'name' => 'Toko COD',
            'slug' => 'toko-cod',
            'city' => 'Jakarta Selatan',
            'status' => 'active',
        ]);
        $category = Category::create(['name' => 'Elektronik', 'slug' => 'elektronik', 'status' => 'active']);
        $product = Product::create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => 'Tas Kurir',
            'slug' => 'tas-kurir-'.uniqid(),
            'weight_gram' => 750,
            'status' => 'active',
        ]);
        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'SKU-COD-1',
            'variant_name' => 'Hitam',
            'price_amount' => 100000,
            'status' => 'active',
        ]);
        Inventory::create([
            'product_variant_id' => $variant->id,
            'available_quantity' => 10,
            'reserved_quantity' => 0,
            'sold_quantity' => 0,
        ]);

        $provider = ShippingProvider::create([
            'code' => 'anterin',
            'name' => 'AnterIn Express',
            'provider_type' => 'internal',
            'is_active' => true,
        ]);
        $service = ShippingService::create([
            'shipping_provider_id' => $provider->id,
            'service_code' => 'reg',
            'service_name' => 'AnterIn Regular',
            'estimated_min_days' => 1,
            'estimated_max_days' => 2,
            'is_active' => true,
        ]);

        $courier = User::factory()->create();
        $courier->roles()->attach($courierRole->id);

        // 1) COD Checkout
        $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/cart/items', [
            'variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertStatus(200);

        $codRes = $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/checkout', [
            'address_id' => $address->id,
            'payment_method' => 'cod',
            'store_shipping' => [[
                'store_id' => $store->id,
                'shipping_service_code' => 'anterin:reg',
                'shipping_amount' => 25000,
            ]],
        ])->assertStatus(201);

        $codOrderId = $codRes->json('data.order.id');
        $codSellerOrderId = $codRes->json('data.seller_orders.0.id');

        $this->assertEquals('processing', $codRes->json('data.order.order_status'));
        $this->assertEquals('cod', $codRes->json('data.payment.provider'));
        $this->assertEquals('accepted', SellerOrder::findOrFail($codSellerOrderId)->seller_status);

        // Seller ships and courier marks DELIVERED -> COD payment & ledger settle automatically
        $shipment = Shipment::create([
            'seller_order_id' => $codSellerOrderId,
            'shipping_provider_id' => $provider->id,
            'shipping_service_id' => $service->id,
            'tracking_number' => 'ANT-COD-001',
            'shipping_status' => 'in_transit',
            'shipping_cost_amount' => 25000,
            'buyer_shipping_amount' => 25000,
            'origin_snapshot_json' => ['city' => 'Jakarta Selatan'],
            'destination_snapshot_json' => ['city' => 'Bandung'],
        ]);

        app(ShippingManager::class)->addTrackingEvent($shipment->tracking_number, 'DELIVERED', 'Diterima pembeli (COD)', 'Bandung');

        $codPayment = Payment::where('order_id', $codOrderId)->firstOrFail();
        $this->assertEquals('paid', $codPayment->status);
        $this->assertNotNull($codPayment->paid_at);
        $this->assertDatabaseHas('financial_ledger_entries', [
            'order_id' => $codOrderId,
            'entry_type' => 'payment_received',
            'idempotency_key' => 'LEDGER-COD-'.$codRes->json('data.order.order_number'),
        ]);

        // 2) Midtrans VA Checkout forwards enabled_payments
        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-va-123',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-va-123',
            ], 201),
        ]);

        $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/cart/items', [
            'variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertStatus(200);

        $vaRes = $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/checkout', [
            'address_id' => $address->id,
            'payment_method' => 'midtrans_va',
            'store_shipping' => [[
                'store_id' => $store->id,
                'shipping_service_code' => 'anterin:reg',
                'shipping_amount' => 25000,
            ]],
        ])->assertStatus(201)
            ->assertJsonPath('data.payment.provider', 'midtrans')
            ->assertJsonPath('data.payment.channel', 'midtrans_va');

        $vaRef = $vaRes->json('data.payment.payment_reference');
        $this->actingAs($buyer, 'sanctum')
            ->getJson("/api/v1/payments/{$vaRef}")
            ->assertStatus(200)
            ->assertJsonPath('data.snap_token', 'snap-va-123');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), 'snap/v1/transactions')
                && ($request->data()['enabled_payments'] ?? null) === ['bca_va', 'bni_va', 'bri_va', 'permata_va', 'echannel', 'cimb_va'];
        });
    }
}
