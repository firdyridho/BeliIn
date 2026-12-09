<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use App\Modules\Shipping\Models\Shipment;
use App\Modules\Shipping\Models\ShippingProvider;
use App\Modules\Shipping\Models\ShippingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class LogisticsPanelTest extends TestCase
{
    use RefreshDatabase;

    public function test_operator_can_assign_courier_and_courier_can_deliver_with_proof(): void
    {
        Storage::fake('public');

        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $operatorRole = Role::create(['name' => 'AnterIn Operator', 'slug' => 'anterin_operator']);
        $courierRole = Role::create(['name' => 'Courier', 'slug' => 'courier']);

        $buyer = User::factory()->create();
        $buyer->roles()->attach($buyerRole->id);

        $operator = User::factory()->create();
        $operator->roles()->attach($operatorRole->id);

        $courier1 = User::factory()->create(['name' => 'Kurir Satu']);
        $courier1->roles()->attach($courierRole->id);

        $courier2 = User::factory()->create(['name' => 'Kurir Dua']);
        $courier2->roles()->attach($courierRole->id);

        $sellerUser = User::factory()->create();
        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        $store = Store::create(['seller_id' => $seller->id, 'name' => 'Toko Jaya', 'slug' => 'toko-jaya', 'status' => 'active']);

        $order = Order::create([
            'order_number' => 'ORD-LOG-001',
            'buyer_id' => $buyer->id,
            'shipping_address_snapshot_json' => ['recipient_name' => 'Budi', 'city' => 'Jakarta', 'address_line' => 'Jl. Sudirman'],
            'subtotal_amount' => 100000,
            'shipping_amount' => 12000,
            'service_fee_amount' => 1000,
            'total_amount' => 113000,
            'order_status' => 'processing',
        ]);

        $sellerOrder = SellerOrder::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-LOG-001',
            'subtotal_amount' => 100000,
            'shipping_amount' => 12000,
            'seller_status' => 'ready_to_ship',
        ]);

        $provider = ShippingProvider::create(['code' => 'anterin', 'name' => 'AnterIn Express', 'provider_type' => 'internal']);
        $service = ShippingService::create(['shipping_provider_id' => $provider->id, 'service_code' => 'REG', 'service_name' => 'AnterIn Reguler']);

        $shipment = Shipment::create([
            'seller_order_id' => $sellerOrder->id,
            'shipping_provider_id' => $provider->id,
            'shipping_service_id' => $service->id,
            'tracking_number' => 'ANT-TEST-999',
            'status' => 'pending_pickup',
            'origin_snapshot_json' => ['store_name' => 'Toko Jaya', 'city' => 'Jakarta'],
            'destination_snapshot_json' => ['recipient_name' => 'Budi', 'city' => 'Jakarta'],
            'shipping_cost_amount' => 12000,
            'buyer_shipping_amount' => 12000,
        ]);

        // Buyer cannot access logistics
        $this->actingAs($buyer, 'sanctum')
            ->getJson('/api/v1/logistics/overview')
            ->assertStatus(403);

        // Operator assigns courier1
        $this->actingAs($operator, 'sanctum')
            ->postJson("/api/v1/logistics/shipments/{$shipment->id}/assign", [
                'courier_id' => $courier1->id,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.courier.id', $courier1->id);

        // Courier2 cannot update courier1's shipment
        $this->actingAs($courier2, 'sanctum')
            ->postJson("/api/v1/logistics/shipments/{$shipment->id}/events", [
                'event_code' => 'PICKED_UP',
                'location' => 'Jakarta',
                'description' => 'Dijemput',
            ])
            ->assertStatus(403);

        // Courier1 uploads delivery proof image
        $proofUpload = $this->actingAs($courier1, 'sanctum')
            ->post('/api/v1/logistics/media/upload', [
                'image' => UploadedFile::fake()->image('bukti.jpg', 300, 300),
            ]);

        $proofUpload->assertStatus(201);
        $proofUrl = $proofUpload->json('data.url');

        // Courier1 marks DELIVERED with proof
        $this->actingAs($courier1, 'sanctum')
            ->postJson("/api/v1/logistics/shipments/{$shipment->id}/events", [
                'event_code' => 'DELIVERED',
                'location' => 'Rumah Budi, Jakarta',
                'description' => 'Paket diterima langsung oleh Budi',
                'delivery_proof_note' => 'Diterima oleh Budi (Pemilik)',
                'delivery_proof_image' => $proofUrl,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'delivered')
            ->assertJsonPath('data.delivery_proof_note', 'Diterima oleh Budi (Pemilik)')
            ->assertJsonPath('data.delivery_proof_image', $proofUrl);

        $this->assertEquals('delivered', $sellerOrder->fresh()->seller_status);
        $this->assertEquals('completed', $order->fresh()->order_status);
    }
}
