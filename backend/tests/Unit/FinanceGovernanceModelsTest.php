<?php

namespace Tests\Unit;

use App\Models\User;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\OrderItem;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\CommissionRule;
use App\Modules\Payment\Models\CommissionSnapshot;
use App\Modules\Payment\Models\FinancialAdjustment;
use App\Modules\Payment\Models\FinancialPolicy;
use App\Modules\Payment\Models\Reconciliation;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FinanceGovernanceModelsTest extends TestCase
{
    use RefreshDatabase;

    public function test_finance_governance_tables_models_and_casts_work_properly(): void
    {
        $user = User::factory()->create();
        $category = Category::create([
            'name' => 'Elektronik',
            'slug' => 'elektronik',
            'status' => 'active',
        ]);
        $seller = Seller::create([
            'user_id' => $user->id,
            'status' => 'verified',
            'verified_at' => now(),
        ]);
        $store = Store::create([
            'seller_id' => $seller->id,
            'name' => 'Toko Uji',
            'slug' => 'toko-uji',
            'status' => 'active',
        ]);

        $policy = FinancialPolicy::create([
            'commission_mode' => 'custom',
            'buyer_service_fee_type' => 'percent',
            'buyer_service_fee_value' => 150,
            'buyer_service_fee_max' => 5000,
            'seller_payout_fee_type' => 'flat',
            'seller_payout_fee_value' => 2500,
            'min_payout_amount' => 25000,
            'payout_auto_approve' => false,
            'reservation_ttl_minutes' => 20,
            'updated_by' => $user->id,
        ]);

        $this->assertSame('custom', $policy->commission_mode);
        $this->assertSame(150, $policy->buyer_service_fee_value);
        $this->assertSame(5000, $policy->buyer_service_fee_max);
        $this->assertFalse($policy->payout_auto_approve);
        $this->assertSame(20, $policy->reservation_ttl_minutes);

        $rule = CommissionRule::create([
            'name' => 'Komisi Kategori Elektronik',
            'scope_type' => 'category',
            'category_id' => $category->id,
            'rate_basis_points' => 350,
            'fixed_amount' => 500,
            'priority' => 10,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $this->assertSame(350, $rule->rate_basis_points);
        $this->assertSame(500, $rule->fixed_amount);

        $product = Product::create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => 'Speaker Uji',
            'slug' => 'speaker-uji',
            'status' => 'published',
        ]);
        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'SPK-01',
            'variant_name' => 'Hitam',
            'price_amount' => 100000,
            'status' => 'active',
        ]);
        $order = Order::create([
            'order_number' => 'ORD-GOV-001',
            'buyer_id' => $user->id,
            'shipping_address_snapshot_json' => ['city' => 'Jakarta'],
            'subtotal_amount' => 100000,
            'shipping_amount' => 10000,
            'service_fee_amount' => 1500,
            'total_amount' => 111500,
            'order_status' => 'pending_payment',
        ]);
        $sellerOrder = SellerOrder::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-GOV-001',
            'subtotal_amount' => 100000,
            'shipping_amount' => 10000,
            'commission_amount' => 4000,
            'seller_status' => 'pending',
        ]);
        $orderItem = OrderItem::create([
            'seller_order_id' => $sellerOrder->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'product_name_snapshot' => 'Speaker Uji',
            'variant_name_snapshot' => 'Hitam',
            'sku_snapshot' => 'SPK-01',
            'unit_price_amount' => 100000,
            'quantity' => 1,
            'line_total_amount' => 100000,
            'commission_rate_snapshot' => 350,
            'commission_amount_snapshot' => 4000,
        ]);

        $snapshot = CommissionSnapshot::create([
            'order_item_id' => $orderItem->id,
            'seller_order_id' => $sellerOrder->id,
            'store_id' => $store->id,
            'commission_rule_id' => $rule->id,
            'scope_type' => 'category',
            'rate_basis_points' => 350,
            'fixed_amount' => 500,
            'commission_amount' => 4000,
            'snapshot_json' => ['rule_name' => $rule->name],
        ]);

        $this->assertSame(4000, $sellerOrder->commission_amount);
        $this->assertSame(350, $orderItem->commission_rate_snapshot);
        $this->assertSame(['rule_name' => 'Komisi Kategori Elektronik'], $snapshot->snapshot_json);

        $reconciliation = Reconciliation::create([
            'reference_number' => 'REC-20261212-001',
            'period_start' => '2026-12-01',
            'period_end' => '2026-12-12',
            'expected_payments_total' => 111500,
            'ledger_credits_total' => 111500,
            'seller_payouts_total' => 0,
            'refunds_total' => 0,
            'net_expected_cash' => 111500,
            'net_ledger_cash' => 111500,
            'discrepancy_amount' => 0,
            'status' => 'matched',
            'created_by' => $user->id,
        ]);

        $adjustment = FinancialAdjustment::create([
            'reconciliation_id' => $reconciliation->id,
            'account_owner_type' => 'seller',
            'account_owner_id' => $seller->id,
            'adjustment_type' => 'manual_credit',
            'direction' => 'credit',
            'amount' => 5000,
            'reason' => 'Koreksi selisih komisi',
            'created_by' => $user->id,
        ]);

        $this->assertSame('matched', $reconciliation->status);
        $this->assertSame(5000, $adjustment->amount);
        $this->assertSame('seller', $adjustment->account_owner_type);
    }
}
