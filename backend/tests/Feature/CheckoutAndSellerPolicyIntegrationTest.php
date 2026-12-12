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
use App\Modules\Payment\Models\CommissionRule;
use App\Modules\Payment\Models\FinancialAdjustment;
use App\Modules\Payment\Models\FinancialPolicy;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\SellerPayoutAccount;
use App\Modules\Seller\Models\Store;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CheckoutAndSellerPolicyIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_checkout_fee_policy_endpoint_and_dynamic_service_fee_and_commission_snapshots(): void
    {
        // 1. Default policy check (unseeded DB)
        $this->getJson('/api/v1/checkout/fee-policy')
            ->assertStatus(200)
            ->assertJsonPath('data.buyer_service_fee_type', 'flat')
            ->assertJsonPath('data.buyer_service_fee_value', 1000);

        // 2. Configure percent buyer fee with max cap and custom commission rules
        FinancialPolicy::create([
            'commission_mode' => 'custom',
            'buyer_service_fee_type' => 'percent',
            'buyer_service_fee_value' => 200, // 2%
            'buyer_service_fee_max' => 3000,
            'seller_payout_fee_type' => 'flat',
            'seller_payout_fee_value' => 0,
            'min_payout_amount' => 10000,
            'payout_auto_approve' => true,
            'reservation_ttl_minutes' => 25,
        ]);

        $this->getJson('/api/v1/checkout/fee-policy')
            ->assertStatus(200)
            ->assertJsonPath('data.buyer_service_fee_type', 'percent')
            ->assertJsonPath('data.buyer_service_fee_value', 200)
            ->assertJsonPath('data.buyer_service_fee_max', 3000);

        $buyer = User::factory()->create();
        $address = UserAddress::create([
            'user_id' => $buyer->id,
            'recipient_name' => 'Ani',
            'phone' => '08123456789',
            'address_line' => 'Jl. Merdeka 1',
            'province' => 'DKI Jakarta',
            'city' => 'Jakarta Pusat',
            'district' => 'Gambir',
            'postal_code' => '10110',
            'is_default' => true,
        ]);

        $category = Category::create(['name' => 'Elektronik', 'slug' => 'elektronik', 'status' => 'active']);

        $sellerAUser = User::factory()->create();
        $sellerA = Seller::create(['user_id' => $sellerAUser->id, 'status' => 'verified']);
        $storeA = Store::create(['seller_id' => $sellerA->id, 'name' => 'Toko A', 'slug' => 'toko-a', 'status' => 'active']);

        $sellerBUser = User::factory()->create();
        $sellerB = Seller::create(['user_id' => $sellerBUser->id, 'status' => 'verified']);
        $storeB = Store::create(['seller_id' => $sellerB->id, 'name' => 'Toko B', 'slug' => 'toko-b', 'status' => 'active']);

        // Store A gets 2% override, Category Elektronik gets 4%
        $storeRule = CommissionRule::create([
            'name' => 'Toko A VIP 2%',
            'scope_type' => 'store',
            'store_id' => $storeA->id,
            'rate_basis_points' => 200,
            'status' => 'active',
        ]);
        CommissionRule::create([
            'name' => 'Elektronik 4%',
            'scope_type' => 'category',
            'category_id' => $category->id,
            'rate_basis_points' => 400,
            'status' => 'active',
        ]);

        $prodA = Product::create(['store_id' => $storeA->id, 'category_id' => $category->id, 'name' => 'Item A', 'slug' => 'item-a', 'weight_gram' => 500]);
        $varA = ProductVariant::create(['product_id' => $prodA->id, 'sku' => 'SKU-A', 'variant_name' => 'Std', 'price_amount' => 100000, 'status' => 'active']);
        Inventory::create(['product_variant_id' => $varA->id, 'available_quantity' => 5, 'reserved_quantity' => 0, 'sold_quantity' => 0]);

        $prodB = Product::create(['store_id' => $storeB->id, 'category_id' => $category->id, 'name' => 'Item B', 'slug' => 'item-b', 'weight_gram' => 500]);
        $varB = ProductVariant::create(['product_id' => $prodB->id, 'sku' => 'SKU-B', 'variant_name' => 'Std', 'price_amount' => 100000, 'status' => 'active']);
        Inventory::create(['product_variant_id' => $varB->id, 'available_quantity' => 5, 'reserved_quantity' => 0, 'sold_quantity' => 0]);

        $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/cart/items', ['variant_id' => $varA->id, 'quantity' => 1]);
        $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/cart/items', ['variant_id' => $varB->id, 'quantity' => 1]);

        $res = $this->actingAs($buyer, 'sanctum')->postJson('/api/v1/checkout', [
            'address_id' => $address->id,
            'store_shipping' => [
                ['store_id' => $storeA->id, 'shipping_service_code' => 'reg', 'shipping_amount' => 10000],
                ['store_id' => $storeB->id, 'shipping_service_code' => 'reg', 'shipping_amount' => 10000],
            ],
        ]);

        // Subtotal 200.000 * 2% = 4.000 -> capped at 3.000! Total = 200.000 + 20.000 + 3.000 = 223.000
        $res->assertStatus(201)
            ->assertJsonPath('data.order.service_fee_amount', 3000)
            ->assertJsonPath('data.order.total_amount', 223000);

        $orderId = $res->json('data.order.id');
        $soA = SellerOrder::where('order_id', $orderId)->where('store_id', $storeA->id)->first();
        $soB = SellerOrder::where('order_id', $orderId)->where('store_id', $storeB->id)->first();

        $this->assertSame(2000, $soA->commission_amount); // 2% of 100.000
        $this->assertSame(4000, $soB->commission_amount); // 4% of 100.000

        // Updating Store A rule to 9% later must NOT alter existing snapshot
        $storeRule->update(['rate_basis_points' => 900]);
        $this->assertSame(2000, $soA->fresh()->commission_amount);
    }

    public function test_seller_payout_respects_policy_min_amount_fee_manual_approval_and_adjustments(): void
    {
        $adminRole = Role::create(['name' => 'Admin', 'slug' => 'admin']);
        $admin = User::factory()->create();
        $admin->roles()->attach($adminRole->id);

        $buyer = User::factory()->create();
        $sellerUser = User::factory()->create();
        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        $store = Store::create(['seller_id' => $seller->id, 'name' => 'Toko Kebijakan', 'slug' => 'toko-kebijakan', 'status' => 'active']);

        FinancialPolicy::create([
            'commission_mode' => 'global',
            'buyer_service_fee_type' => 'flat',
            'buyer_service_fee_value' => 1000,
            'seller_payout_fee_type' => 'flat',
            'seller_payout_fee_value' => 2500,
            'min_payout_amount' => 50000,
            'payout_auto_approve' => false,
            'reservation_ttl_minutes' => 15,
        ]);

        $order = Order::create([
            'order_number' => 'ORD-POL-1',
            'buyer_id' => $buyer->id,
            'shipping_address_snapshot_json' => ['city' => 'Jakarta'],
            'subtotal_amount' => 200000,
            'shipping_amount' => 10000,
            'service_fee_amount' => 1000,
            'total_amount' => 211000,
            'order_status' => 'completed',
        ]);

        SellerOrder::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-POL-1',
            'subtotal_amount' => 200000,
            'discount_amount' => 0,
            'shipping_amount' => 10000,
            'commission_amount' => 10000,
            'seller_status' => 'delivered',
            'completed_at' => now(),
        ]);

        // Seller credit adjustment +15.000 -> net available = 190.000 + 15.000 = 205.000
        FinancialAdjustment::create([
            'account_owner_type' => 'seller',
            'account_owner_id' => $seller->id,
            'adjustment_type' => 'manual_credit',
            'direction' => 'credit',
            'amount' => 15000,
            'reason' => 'Kompensasi ongkir',
            'created_by' => $admin->id,
        ]);

        $summaryRes = $this->actingAs($sellerUser, 'sanctum')->getJson('/api/v1/seller/finance/summary');
        $summaryRes->assertStatus(200)
            ->assertJsonPath('data.summary.available_balance', 205000)
            ->assertJsonPath('data.summary.policy.min_payout_amount', 50000)
            ->assertJsonPath('data.summary.policy.seller_payout_fee_value', 2500)
            ->assertJsonPath('data.summary.policy.payout_auto_approve', false);

        $account = SellerPayoutAccount::create([
            'seller_id' => $seller->id,
            'account_type' => 'bank',
            'provider_name' => 'BCA',
            'holder_name' => 'SELLER TEST',
            'account_number_masked' => '**** 1234',
            'account_number_last4' => '1234',
            'is_default' => true,
            'status' => 'active',
        ]);

        // Below min_payout_amount (50.000) fails
        $this->actingAs($sellerUser, 'sanctum')->postJson('/api/v1/seller/payouts', [
            'payout_account_id' => $account->id,
            'amount' => 30000,
        ])->assertStatus(422);

        // Valid withdrawal enters 'pending' without ledger entry yet, deducting fee 2.500
        $payoutRes = $this->actingAs($sellerUser, 'sanctum')->postJson('/api/v1/seller/payouts', [
            'payout_account_id' => $account->id,
            'amount' => 100000,
        ]);
        $payoutRes->assertStatus(201)
            ->assertJsonPath('data.amount', 100000)
            ->assertJsonPath('data.fee_amount', 2500)
            ->assertJsonPath('data.net_amount', 97500)
            ->assertJsonPath('data.status', 'pending');

        $this->assertDatabaseMissing('financial_ledger_entries', [
            'account_owner_type' => 'seller',
            'account_owner_id' => $seller->id,
            'entry_type' => 'seller_payout',
        ]);
    }
}
