<?php

namespace Tests\Unit;

use App\Models\User;
use App\Modules\Catalog\Models\Category;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\CommissionRule;
use App\Modules\Payment\Models\FinancialPolicy;
use App\Modules\Payment\Services\CommissionService;
use App\Modules\Payment\Services\FinancialPolicyService;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FinancialPolicyAndCommissionServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_policy_service_returns_safe_defaults_and_calculates_fees(): void
    {
        $service = app(FinancialPolicyService::class);
        $default = $service->getActivePolicy();

        $this->assertSame('global', $default->commission_mode);
        $this->assertSame('flat', $default->buyer_service_fee_type);
        $this->assertSame(1000, $default->buyer_service_fee_value);
        $this->assertSame(10000, $default->min_payout_amount);
        $this->assertTrue($default->payout_auto_approve);
        $this->assertSame(15, $default->reservation_ttl_minutes);

        $this->assertSame(1000, $service->calculateBuyerServiceFee(250000));
        $this->assertSame(0, $service->calculateSellerPayoutFee(100000));

        $user = User::factory()->create();
        $percentPolicy = $service->updatePolicy([
            'commission_mode' => 'custom',
            'buyer_service_fee_type' => 'percent',
            'buyer_service_fee_value' => 250, // 2.50%
            'buyer_service_fee_max' => 5000,
            'seller_payout_fee_type' => 'percent',
            'seller_payout_fee_value' => 100, // 1.00%
            'min_payout_amount' => 50000,
            'payout_auto_approve' => false,
            'reservation_ttl_minutes' => 30,
        ], $user->id);

        // 2.5% of 100.000 = 2.500 (below max)
        $this->assertSame(2500, $service->calculateBuyerServiceFee(100000, $percentPolicy));
        // 2.5% of 1.000.000 = 25.000 -> clamped to 5.000
        $this->assertSame(5000, $service->calculateBuyerServiceFee(1000000, $percentPolicy));
        // 1% of 100.000 = 1.000
        $this->assertSame(1000, $service->calculateSellerPayoutFee(100000, $percentPolicy));

        // Flat payout fee larger than payout amount must clamp safely
        $highFlat = new FinancialPolicy([
            'seller_payout_fee_type' => 'flat',
            'seller_payout_fee_value' => 150000,
        ]);
        $this->assertSame(100000, $service->calculateSellerPayoutFee(100000, $highFlat));
    }

    public function test_commission_service_respects_global_vs_custom_mode_priority_and_effective_dates(): void
    {
        $user = User::factory()->create();
        $category = Category::create(['name' => 'Fashion', 'slug' => 'fashion', 'status' => 'active']);
        $seller = Seller::create(['user_id' => $user->id, 'status' => 'verified']);
        $store = Store::create(['seller_id' => $seller->id, 'name' => 'Toko A', 'slug' => 'toko-a', 'status' => 'active']);

        CommissionRule::create([
            'name' => 'Global 6%',
            'scope_type' => 'global',
            'rate_basis_points' => 600,
            'fixed_amount' => 0,
            'status' => 'active',
        ]);
        CommissionRule::create([
            'name' => 'Kategori Fashion 4%',
            'scope_type' => 'category',
            'category_id' => $category->id,
            'rate_basis_points' => 400,
            'fixed_amount' => 500,
            'status' => 'active',
        ]);
        CommissionRule::create([
            'name' => 'Toko A Spesial 2.5%',
            'scope_type' => 'store',
            'store_id' => $store->id,
            'rate_basis_points' => 250,
            'fixed_amount' => 0,
            'status' => 'active',
        ]);
        // Expired store rule should be ignored even with higher priority
        CommissionRule::create([
            'name' => 'Toko A Expired 1%',
            'scope_type' => 'store',
            'store_id' => $store->id,
            'rate_basis_points' => 100,
            'priority' => 99,
            'effective_until' => now()->subDay(),
            'status' => 'active',
        ]);

        $commissionService = app(CommissionService::class);
        $policyService = app(FinancialPolicyService::class);

        // Default mode is 'global' -> ignores category & store rules
        $resolvedGlobal = $commissionService->resolveRuleForProduct($store->id, $category->id);
        $this->assertSame('global', $resolvedGlobal['scope_type']);
        $this->assertSame(600, $resolvedGlobal['rate_basis_points']);

        // Switch to 'custom' -> store > category > global
        $policyService->updatePolicy(['commission_mode' => 'custom'], $user->id);

        $resolvedStore = $commissionService->resolveRuleForProduct($store->id, $category->id);
        $this->assertSame('store', $resolvedStore['scope_type']);
        $this->assertSame(250, $resolvedStore['rate_basis_points']);
        $this->assertSame(5000, $commissionService->computeItemCommission(200000, 1, $resolvedStore));

        // Different store in Fashion category -> falls back to category rule
        $resolvedCategory = $commissionService->resolveRuleForProduct(999999, $category->id);
        $this->assertSame('category', $resolvedCategory['scope_type']);
        $this->assertSame(400, $resolvedCategory['rate_basis_points']);
        // 4% of 100.000 = 4.000 + (500 * 2 qty) = 5.000
        $this->assertSame(5000, $commissionService->computeItemCommission(100000, 2, $resolvedCategory));

        // Legacy vs snapshot SellerOrder commission computation
        $order = Order::create([
            'order_number' => 'ORD-LEG-1',
            'buyer_id' => $user->id,
            'shipping_address_snapshot_json' => ['city' => 'Bandung'],
            'subtotal_amount' => 200000,
            'shipping_amount' => 0,
            'service_fee_amount' => 1000,
            'total_amount' => 201000,
            'order_status' => 'completed',
        ]);

        $legacyOrder = SellerOrder::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-LEG-1',
            'subtotal_amount' => 200000,
            'discount_amount' => 0,
            'shipping_amount' => 0,
            'commission_amount' => null,
            'seller_status' => 'completed',
        ]);
        $this->assertSame(10000, $commissionService->computeSellerOrderCommission($legacyOrder));

        $snapshotOrder = SellerOrder::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-SNAP-1',
            'subtotal_amount' => 200000,
            'discount_amount' => 0,
            'shipping_amount' => 0,
            'commission_amount' => 0,
            'seller_status' => 'completed',
        ]);
        $this->assertSame(0, $commissionService->computeSellerOrderCommission($snapshotOrder));
    }
}
