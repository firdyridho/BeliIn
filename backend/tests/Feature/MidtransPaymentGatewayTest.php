<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Payment\Models\Payment;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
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
}
