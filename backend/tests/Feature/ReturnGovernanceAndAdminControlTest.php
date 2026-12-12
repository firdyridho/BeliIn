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
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReturnGovernanceAndAdminControlTest extends TestCase
{
    use RefreshDatabase;

    private function seedRoles(): array
    {
        $roles = [];
        foreach (['admin', 'seller', 'buyer', 'finance', 'moderator', 'anterin_operator', 'courier'] as $slug) {
            $roles[$slug] = Role::create(['name' => ucfirst($slug), 'slug' => $slug]);
        }
        return $roles;
    }

    public function test_product_return_policy_cannot_contradict_app_standard_and_4_stage_return_gate_works(): void
    {
        $roles = $this->seedRoles();

        $admin = User::factory()->create();
        $admin->roles()->attach($roles['admin']->id);

        $moderator = User::factory()->create();
        $moderator->roles()->attach($roles['moderator']->id);

        $finance = User::factory()->create();
        $finance->roles()->attach($roles['finance']->id);

        $sellerUser = User::factory()->create();
        $sellerUser->roles()->attach($roles['seller']->id);

        $buyer = User::factory()->create();
        $buyer->roles()->attach($roles['buyer']->id);

        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        $store = Store::create([
            'seller_id' => $seller->id,
            'name' => 'Toko Kebijakan Retur',
            'slug' => 'toko-kebijakan-retur',
            'city' => 'Jakarta Selatan',
            'status' => 'active',
        ]);
        $category = Category::create(['name' => 'Gadget', 'slug' => 'gadget', 'status' => 'active']);

        // 1. Admin updates global app return policy (minimum 5 days)
        $this->actingAs($admin, 'sanctum')
            ->putJson('/api/v1/admin/return-policy', [
                'min_return_window_days' => 5,
                'max_return_window_days' => 14,
                'require_evidence_image' => true,
                'allowed_reason_codes' => ['damaged', 'wrong_item', 'not_as_described', 'missing_parts'],
                'policy_guidelines' => 'Minimal garansi retur 5 hari wajib foto bukti unboxing.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.min_return_window_days', 5);

        // 2. Seller product creation fails if return_window_days < app minimum OR contradictory phrase
        $this->actingAs($sellerUser, 'sanctum')
            ->postJson('/api/v1/seller/products', [
                'category_id' => $category->id,
                'name' => 'Headset Wireless',
                'weight_gram' => 300,
                'return_window_days' => 2,
                'return_policy_note' => 'Bisa ditukar',
                'variants' => [['sku' => 'HS-01', 'variant_name' => 'Hitam', 'price_amount' => 200000, 'initial_stock' => 5]],
            ])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'RETURN_POLICY_CONFLICT');

        $this->actingAs($sellerUser, 'sanctum')
            ->postJson('/api/v1/seller/products', [
                'category_id' => $category->id,
                'name' => 'Headset Wireless',
                'weight_gram' => 300,
                'return_window_days' => 7,
                'return_policy_note' => 'Maaf toko tidak menerima retur sama sekali.',
                'variants' => [['sku' => 'HS-02', 'variant_name' => 'Hitam', 'price_amount' => 200000, 'initial_stock' => 5]],
            ])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'RETURN_POLICY_CONFLICT');

        // Valid custom product return rule (>= 5 days) succeeds
        $prodRes = $this->actingAs($sellerUser, 'sanctum')
            ->postJson('/api/v1/seller/products', [
                'category_id' => $category->id,
                'name' => 'Headset Wireless Pro',
                'weight_gram' => 300,
                'return_window_days' => 7,
                'return_policy_note' => 'Garansi tukar baru 7 hari wajib video unboxing & kotak lengkap.',
                'variants' => [['sku' => 'HS-PRO-1', 'variant_name' => 'Black', 'price_amount' => 250000, 'initial_stock' => 5]],
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.return_window_days', 7);

        $productId = $prodRes->json('data.id');
        $variant = ProductVariant::where('product_id', $productId)->firstOrFail();

        // 3. Buyer gets delivered order & submits return (fails without evidence image when required)
        $order = Order::create([
            'order_number' => 'ORD-RET-001',
            'buyer_id' => $buyer->id,
            'shipping_address_snapshot_json' => ['city' => 'Jakarta Selatan'],
            'subtotal_amount' => 250000,
            'total_amount' => 260000,
            'order_status' => 'completed',
        ]);
        $sellerOrder = SellerOrder::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-RET-001',
            'subtotal_amount' => 250000,
            'shipping_amount' => 10000,
            'seller_status' => 'delivered',
            'completed_at' => now(),
        ]);
        OrderItem::create([
            'seller_order_id' => $sellerOrder->id,
            'product_id' => $productId,
            'product_variant_id' => $variant->id,
            'product_name_snapshot' => 'Headset Wireless Pro',
            'variant_name_snapshot' => 'Black',
            'sku_snapshot' => 'HS-PRO-1',
            'unit_price_amount' => 250000,
            'quantity' => 1,
            'line_total_amount' => 250000,
        ]);

        // Missing evidence photo -> 422
        $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/returns', [
                'seller_order_id' => $sellerOrder->id,
                'reason_code' => 'damaged',
                'reason_detail' => 'Speaker sebelah kiri mati total saat dites.',
            ])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'RETURN_EVIDENCE_REQUIRED');

        // Valid return -> requested
        $retRes = $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/returns', [
                'seller_order_id' => $sellerOrder->id,
                'reason_code' => 'damaged',
                'reason_detail' => 'Speaker sebelah kiri mati total saat dites.',
                'evidence_image' => 'returns/proof.jpg',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'requested');

        $returnId = $retRes->json('data.id');

        // Finance CANNOT refund before Moderator + Seller approve
        $this->actingAs($finance, 'sanctum')
            ->postJson("/api/v1/finance/returns/{$returnId}/resolve", ['action' => 'refund'])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'RETURN_NOT_READY_FOR_FINANCE');

        // Moderator verifies -> moderator_approved
        $this->actingAs($moderator, 'sanctum')
            ->postJson("/api/v1/moderation/disputes/{$returnId}/verify", [
                'decision' => 'approve',
                'moderator_note' => 'Foto sesuai syarat retur platform dan masih dalam 7 hari.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'moderator_approved');

        // Still blocked at Finance before Seller approves
        $this->actingAs($finance, 'sanctum')
            ->postJson("/api/v1/finance/returns/{$returnId}/resolve", ['action' => 'refund'])
            ->assertStatus(422);

        // Seller approves -> seller_approved
        $this->actingAs($sellerUser, 'sanctum')
            ->postJson("/api/v1/seller/returns/{$returnId}/respond", [
                'decision' => 'approve',
                'seller_note' => 'Setuju refund.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'seller_approved');

        // Finance can now disburse refund -> refunded
        $this->actingAs($finance, 'sanctum')
            ->postJson("/api/v1/finance/returns/{$returnId}/resolve", [
                'action' => 'refund',
                'finance_note' => 'Refund berhasil ditransfer.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'refunded');
    }

    public function test_admin_can_create_staff_seller_accounts_and_has_full_cross_module_control(): void
    {
        $roles = $this->seedRoles();

        $admin = User::factory()->create(['name' => 'Super Admin']);
        $admin->roles()->attach($roles['admin']->id);

        // Non-admin cannot create users
        $buyer = User::factory()->create();
        $buyer->roles()->attach($roles['buyer']->id);
        $this->actingAs($buyer, 'sanctum')
            ->postJson('/api/v1/admin/users', [
                'name' => 'Hacker',
                'email' => 'hacker@test.com',
                'password' => 'password123',
                'role' => 'finance',
            ])
            ->assertStatus(403);

        // Admin creates courier & seller accounts directly
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/admin/users', [
                'name' => 'Kurir Baru',
                'email' => 'kurir.baru@anterin.test',
                'phone' => '081233330001',
                'password' => 'password123',
                'role' => 'courier',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.roles.0', 'courier');

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/admin/users', [
                'name' => 'Owner Toko Baru',
                'email' => 'owner.toko@beliin.test',
                'password' => 'password123',
                'role' => 'seller',
                'store_name' => 'Toko Admin Direct',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.roles.0', 'seller');

        $this->assertDatabaseHas('stores', ['name' => 'Toko Admin Direct', 'status' => 'active']);

        // Admin has full visibility & operational control across Finance, Logistics, Moderation, and Monitoring
        $this->actingAs($admin, 'sanctum')->getJson('/api/v1/admin/monitoring')->assertStatus(200);
        $this->actingAs($admin, 'sanctum')->getJson('/api/v1/finance/overview')->assertStatus(200);
        $this->actingAs($admin, 'sanctum')->getJson('/api/v1/logistics/overview')->assertStatus(200);
        $this->actingAs($admin, 'sanctum')->getJson('/api/v1/moderation/overview')->assertStatus(200);
    }
}
