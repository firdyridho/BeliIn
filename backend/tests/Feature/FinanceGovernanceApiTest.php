<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Auth\Models\Role;
use App\Modules\Catalog\Models\Category;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\ReturnRequest;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\CommissionRule;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Payment\Models\Payment;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\SellerPayout;
use App\Modules\Seller\Models\SellerPayoutAccount;
use App\Modules\Seller\Models\Store;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FinanceGovernanceApiTest extends TestCase
{
    use RefreshDatabase;

    private function seedActors(): array
    {
        $buyerRole = Role::create(['name' => 'Buyer', 'slug' => 'buyer']);
        $sellerRole = Role::create(['name' => 'Seller', 'slug' => 'seller']);
        $financeRole = Role::create(['name' => 'Finance', 'slug' => 'finance']);

        $buyer = User::factory()->create(['name' => 'Buyer Uji']);
        $buyer->roles()->attach($buyerRole->id);

        $sellerUser = User::factory()->create(['name' => 'Seller Uji']);
        $sellerUser->roles()->attach($sellerRole->id);

        $finance = User::factory()->create(['name' => 'Finance Uji']);
        $finance->roles()->attach($financeRole->id);

        $seller = Seller::create(['user_id' => $sellerUser->id, 'status' => 'verified', 'verified_at' => now()]);
        $store = Store::create(['seller_id' => $seller->id, 'name' => 'Toko Berkah', 'slug' => 'toko-berkah', 'status' => 'active']);
        $category = Category::create(['name' => 'Gadget', 'slug' => 'gadget', 'status' => 'active']);

        return compact('buyer', 'sellerUser', 'finance', 'seller', 'store', 'category');
    }

    public function test_rbac_blocks_buyer_and_seller_from_finance_governance_endpoints(): void
    {
        $actors = $this->seedActors();

        foreach ([$actors['buyer'], $actors['sellerUser']] as $nonFinance) {
            $this->actingAs($nonFinance, 'sanctum')->getJson('/api/v1/finance/policies')->assertStatus(403);
            $this->actingAs($nonFinance, 'sanctum')->putJson('/api/v1/finance/policies', [])->assertStatus(403);
            $this->actingAs($nonFinance, 'sanctum')->getJson('/api/v1/finance/commission-rules')->assertStatus(403);
            $this->actingAs($nonFinance, 'sanctum')->getJson('/api/v1/finance/reconciliations')->assertStatus(403);
            $this->actingAs($nonFinance, 'sanctum')->getJson('/api/v1/finance/reports')->assertStatus(403);
        }
    }

    public function test_finance_can_manage_policies_and_global_vs_custom_commission_rules(): void
    {
        ['finance' => $finance, 'store' => $store, 'category' => $category] = $this->seedActors();

        // Get default policies
        $this->actingAs($finance, 'sanctum')
            ->getJson('/api/v1/finance/policies')
            ->assertStatus(200)
            ->assertJsonPath('data.policy.commission_mode', 'global')
            ->assertJsonPath('data.policy.buyer_service_fee_value', 1000);

        // Update policies to custom commission mode + percent service fee + manual payout approval
        $this->actingAs($finance, 'sanctum')
            ->putJson('/api/v1/finance/policies', [
                'commission_mode' => 'custom',
                'buyer_service_fee_type' => 'percent',
                'buyer_service_fee_value' => 150,
                'buyer_service_fee_max' => 4500,
                'seller_payout_fee_type' => 'flat',
                'seller_payout_fee_value' => 2000,
                'min_payout_amount' => 25000,
                'payout_auto_approve' => false,
                'reservation_ttl_minutes' => 20,
                'notes' => 'Kebijakan Q4 2026',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.policy.commission_mode', 'custom')
            ->assertJsonPath('data.policy.buyer_service_fee_max', 4500)
            ->assertJsonPath('data.policy.payout_auto_approve', false);

        // Create Global, Category, and Store commission rules
        $globalRes = $this->actingAs($finance, 'sanctum')
            ->postJson('/api/v1/finance/commission-rules', [
                'name' => 'Global Default 6%',
                'scope_type' => 'global',
                'rate_basis_points' => 600,
                'fixed_amount' => 0,
                'priority' => 0,
                'status' => 'active',
            ])
            ->assertStatus(201);

        $catRes = $this->actingAs($finance, 'sanctum')
            ->postJson('/api/v1/finance/commission-rules', [
                'name' => 'Kategori Gadget 4%',
                'scope_type' => 'category',
                'category_id' => $category->id,
                'rate_basis_points' => 400,
                'fixed_amount' => 500,
                'priority' => 5,
                'status' => 'active',
            ])
            ->assertStatus(201);

        $storeRes = $this->actingAs($finance, 'sanctum')
            ->postJson('/api/v1/finance/commission-rules', [
                'name' => 'Toko Berkah VIP 2.5%',
                'scope_type' => 'store',
                'store_id' => $store->id,
                'rate_basis_points' => 250,
                'fixed_amount' => 0,
                'priority' => 10,
                'status' => 'active',
            ])
            ->assertStatus(201);

        $storeRuleId = $storeRes->json('data.id');

        // List filtered by custom scope
        $this->actingAs($finance, 'sanctum')
            ->getJson('/api/v1/finance/commission-rules?scope=custom')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data.rules');

        // Update & toggle
        $this->actingAs($finance, 'sanctum')
            ->putJson("/api/v1/finance/commission-rules/{$storeRuleId}", [
                'name' => 'Toko Berkah VIP 3%',
                'scope_type' => 'store',
                'store_id' => $store->id,
                'rate_basis_points' => 300,
                'fixed_amount' => 0,
                'priority' => 10,
                'status' => 'active',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.rate_basis_points', 300);

        $this->actingAs($finance, 'sanctum')
            ->patchJson("/api/v1/finance/commission-rules/{$storeRuleId}/toggle")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'inactive');

        // Delete custom rule
        $this->actingAs($finance, 'sanctum')
            ->deleteJson("/api/v1/finance/commission-rules/{$storeRuleId}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('commission_rules', ['id' => $storeRuleId]);
        $this->assertDatabaseHas('commission_rules', ['id' => $globalRes->json('data.id')]);
        $this->assertDatabaseHas('commission_rules', ['id' => $catRes->json('data.id')]);
    }

    public function test_finance_can_approve_and_reject_pending_seller_payouts(): void
    {
        ['finance' => $finance, 'seller' => $seller] = $this->seedActors();

        $account = SellerPayoutAccount::create([
            'seller_id' => $seller->id,
            'account_type' => 'bank',
            'provider_name' => 'BCA',
            'holder_name' => 'SELLER UJI',
            'account_number_masked' => '**** 9999',
            'account_number_last4' => '9999',
            'is_default' => true,
            'status' => 'active',
        ]);

        $pendingApprove = SellerPayout::create([
            'seller_id' => $seller->id,
            'payout_account_id' => $account->id,
            'reference_number' => 'WD-APP-001',
            'amount' => 100000,
            'fee_amount' => 2500,
            'net_amount' => 97500,
            'status' => 'pending',
        ]);

        $pendingReject = SellerPayout::create([
            'seller_id' => $seller->id,
            'payout_account_id' => $account->id,
            'reference_number' => 'WD-REJ-002',
            'amount' => 50000,
            'fee_amount' => 2500,
            'net_amount' => 47500,
            'status' => 'pending',
        ]);

        // View detail
        $this->actingAs($finance, 'sanctum')
            ->getJson("/api/v1/finance/payouts/{$pendingApprove->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.reference_number', 'WD-APP-001')
            ->assertJsonPath('data.net_amount', 97500);

        // Approve writes ledger debit of net_amount (97500)
        $this->actingAs($finance, 'sanctum')
            ->postJson("/api/v1/finance/payouts/{$pendingApprove->id}/approve", [
                'notes' => 'Transfer diverifikasi BCA',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'completed');

        $this->assertDatabaseHas('financial_ledger_entries', [
            'idempotency_key' => 'LEDGER-WD-APP-001',
            'entry_type' => 'seller_payout',
            'direction' => 'debit',
            'amount' => 97500,
        ]);

        // Cannot approve again
        $this->actingAs($finance, 'sanctum')
            ->postJson("/api/v1/finance/payouts/{$pendingApprove->id}/approve")
            ->assertStatus(422);

        // Reject sets status rejected and does not write ledger
        $this->actingAs($finance, 'sanctum')
            ->postJson("/api/v1/finance/payouts/{$pendingReject->id}/reject", [
                'notes' => 'Nomor rekening bermasalah',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'rejected');

        $this->assertDatabaseMissing('financial_ledger_entries', [
            'idempotency_key' => 'LEDGER-WD-REJ-002',
        ]);
    }

    public function test_reconciliation_handles_refunded_payments_adjustments_and_reports_csv(): void
    {
        ['buyer' => $buyer, 'finance' => $finance, 'seller' => $seller, 'store' => $store] = $this->seedActors();

        $today = now()->toDateString();

        // Order 1: Paid (111.000) & still paid
        $order1 = Order::create([
            'order_number' => 'ORD-REC-1',
            'buyer_id' => $buyer->id,
            'shipping_address_snapshot_json' => ['city' => 'Jakarta'],
            'subtotal_amount' => 100000,
            'shipping_amount' => 10000,
            'service_fee_amount' => 1000,
            'total_amount' => 111000,
            'order_status' => 'completed',
        ]);
        Payment::create([
            'order_id' => $order1->id,
            'provider' => 'simulated',
            'provider_payment_id' => 'PAY-REC-1',
            'amount' => 111000,
            'status' => 'paid',
            'paid_at' => now(),
        ]);
        SellerOrder::create([
            'order_id' => $order1->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-REC-1',
            'subtotal_amount' => 100000,
            'shipping_amount' => 10000,
            'commission_amount' => 5000,
            'seller_status' => 'completed',
        ]);
        FinancialLedgerEntry::create([
            'order_id' => $order1->id,
            'account_owner_type' => 'platform',
            'account_owner_id' => 1,
            'entry_type' => 'payment_received',
            'direction' => 'credit',
            'amount' => 111000,
            'currency' => 'IDR',
            'idempotency_key' => 'LEDGER-PAY-REC-1',
            'created_at' => now(),
        ]);

        // Order 2: Paid (51.000) at paid_at, then refunded (50.000) -> payment.status became 'refunded'
        $order2 = Order::create([
            'order_number' => 'ORD-REC-2',
            'buyer_id' => $buyer->id,
            'shipping_address_snapshot_json' => ['city' => 'Bandung'],
            'subtotal_amount' => 50000,
            'shipping_amount' => 0,
            'service_fee_amount' => 1000,
            'total_amount' => 51000,
            'order_status' => 'processing',
        ]);
        Payment::create([
            'order_id' => $order2->id,
            'provider' => 'simulated',
            'provider_payment_id' => 'PAY-REC-2',
            'amount' => 51000,
            'status' => 'refunded',
            'paid_at' => now(),
        ]);
        $so2 = SellerOrder::create([
            'order_id' => $order2->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-REC-2',
            'subtotal_amount' => 50000,
            'shipping_amount' => 0,
            'commission_amount' => 2500,
            'seller_status' => 'refunded',
        ]);
        ReturnRequest::create([
            'return_number' => 'RET-REC-2',
            'order_id' => $order2->id,
            'seller_order_id' => $so2->id,
            'buyer_id' => $buyer->id,
            'store_id' => $store->id,
            'reason_code' => 'damaged',
            'reason_detail' => 'Barang rusak',
            'refund_amount' => 50000,
            'status' => 'refunded',
            'resolved_by' => $finance->id,
            'resolved_at' => now(),
        ]);
        FinancialLedgerEntry::create([
            'order_id' => $order2->id,
            'account_owner_type' => 'platform',
            'account_owner_id' => 1,
            'entry_type' => 'payment_received',
            'direction' => 'credit',
            'amount' => 51000,
            'currency' => 'IDR',
            'idempotency_key' => 'LEDGER-PAY-REC-2',
            'created_at' => now(),
        ]);
        FinancialLedgerEntry::create([
            'order_id' => $order2->id,
            'seller_order_id' => $so2->id,
            'account_owner_type' => 'platform',
            'account_owner_id' => 1,
            'entry_type' => 'refund',
            'direction' => 'debit',
            'amount' => 50000,
            'currency' => 'IDR',
            'idempotency_key' => 'LEDGER-REFUND-RET-REC-2',
            'created_at' => now(),
        ]);

        // Preview reconciliation: expected_payments = 162.000, refunds = 50.000 -> net_expected = 112.000, net_ledger = 112.000, discrepancy = 0
        $previewRes = $this->actingAs($finance, 'sanctum')
            ->postJson('/api/v1/finance/reconciliations/preview', [
                'period_start' => $today,
                'period_end' => $today,
            ]);
        $previewRes->assertStatus(200)
            ->assertJsonPath('data.expected_payments_total', 162000)
            ->assertJsonPath('data.refunds_total', 50000)
            ->assertJsonPath('data.net_expected_cash', 112000)
            ->assertJsonPath('data.net_ledger_cash', 112000)
            ->assertJsonPath('data.discrepancy_amount', 0)
            ->assertJsonPath('data.status', 'matched');

        // Save reconciliation
        $saveRec = $this->actingAs($finance, 'sanctum')
            ->postJson('/api/v1/finance/reconciliations', [
                'period_start' => $today,
                'period_end' => $today,
                'notes' => 'Rekonsiliasi harian cocok',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'matched');

        $recId = $saveRec->json('data.id');

        // Create append-only adjustment (platform manual_credit +2.000)
        $this->actingAs($finance, 'sanctum')
            ->postJson('/api/v1/finance/adjustments', [
                'reconciliation_id' => $recId,
                'account_owner_type' => 'platform',
                'adjustment_type' => 'manual_credit',
                'direction' => 'credit',
                'amount' => 2000,
                'reason' => 'Selisih pembulatan biaya transfer bank',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.amount', 2000);

        $this->assertDatabaseHas('financial_ledger_entries', [
            'entry_type' => 'adjustment',
            'account_owner_type' => 'platform',
            'direction' => 'credit',
            'amount' => 2000,
        ]);

        // Reports & CSV export
        $this->actingAs($finance, 'sanctum')
            ->getJson("/api/v1/finance/reports?date_from={$today}&date_to={$today}&store_id={$store->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.totals.orders_count', 2)
            ->assertJsonPath('data.totals.commission_total', 7500)
            ->assertJsonPath('data.totals.service_fee_total', 2000);

        $csvRes = $this->actingAs($finance, 'sanctum')
            ->get("/api/v1/finance/reports/export?date_from={$today}&date_to={$today}");
        $csvRes->assertStatus(200);
        $this->assertStringContainsString('text/csv', (string) $csvRes->headers->get('content-type'));
        $this->assertStringContainsString('SO-REC-1', $csvRes->streamedContent());
    }

    public function test_seller_debit_adjustment_enforces_available_balance_floor_and_idempotency(): void
    {
        ['buyer' => $buyer, 'finance' => $finance, 'seller' => $seller, 'store' => $store] = $this->seedActors();

        $order = Order::create([
            'order_number' => 'ORD-ADJ-FLR',
            'buyer_id' => $buyer->id,
            'shipping_address_snapshot_json' => ['city' => 'Jakarta'],
            'subtotal_amount' => 100000,
            'shipping_amount' => 0,
            'service_fee_amount' => 1000,
            'total_amount' => 101000,
            'order_status' => 'completed',
        ]);
        SellerOrder::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-ADJ-FLR',
            'subtotal_amount' => 100000,
            'shipping_amount' => 0,
            'commission_amount' => 5000,
            'seller_status' => 'delivered',
        ]); // available_balance = 95.000

        // Debit exceeding 95.000 must be rejected with 422
        $this->actingAs($finance, 'sanctum')
            ->postJson('/api/v1/finance/adjustments', [
                'account_owner_type' => 'seller',
                'account_owner_id' => $seller->id,
                'adjustment_type' => 'manual_debit',
                'direction' => 'debit',
                'amount' => 100000,
                'reason' => 'Potongan melebihi saldo',
            ])
            ->assertStatus(422);

        // Idempotent retry with Idempotency-Key must only create one adjustment & ledger entry
        $this->actingAs($finance, 'sanctum')
            ->withHeader('Idempotency-Key', 'ADJ-RETRY-KEY-1')
            ->postJson('/api/v1/finance/adjustments', [
                'account_owner_type' => 'seller',
                'account_owner_id' => $seller->id,
                'adjustment_type' => 'manual_credit',
                'direction' => 'credit',
                'amount' => 10000,
                'reason' => 'Bonus kompensasi',
            ])
            ->assertStatus(201);

        $this->actingAs($finance, 'sanctum')
            ->withHeader('Idempotency-Key', 'ADJ-RETRY-KEY-1')
            ->postJson('/api/v1/finance/adjustments', [
                'account_owner_type' => 'seller',
                'account_owner_id' => $seller->id,
                'adjustment_type' => 'manual_credit',
                'direction' => 'credit',
                'amount' => 10000,
                'reason' => 'Bonus kompensasi',
            ])
            ->assertStatus(200);

        $this->assertSame(1, \App\Modules\Payment\Models\FinancialAdjustment::where('account_owner_id', $seller->id)->count());
        $this->assertSame(1, FinancialLedgerEntry::where('entry_type', 'adjustment')->count());
    }

    public function test_date_only_effective_until_stays_active_through_end_of_day(): void
    {
        ['finance' => $finance, 'store' => $store, 'category' => $category] = $this->seedActors();
        $today = now()->toDateString();

        $this->actingAs($finance, 'sanctum')
            ->putJson('/api/v1/finance/policies', ['commission_mode' => 'custom'])
            ->assertStatus(200);

        $this->actingAs($finance, 'sanctum')
            ->postJson('/api/v1/finance/commission-rules', [
                'name' => 'Promo Sehari',
                'scope_type' => 'store',
                'store_id' => $store->id,
                'rate_basis_points' => 200,
                'effective_from' => $today,
                'effective_until' => $today,
                'status' => 'active',
            ])
            ->assertStatus(201);

        $resolved = app(\App\Modules\Payment\Services\CommissionService::class)
            ->resolveRuleForProduct($store->id, $category->id, now()->setTime(15, 0, 0));

        $this->assertSame('store', $resolved['scope_type']);
        $this->assertSame(200, $resolved['rate_basis_points']);
    }

    public function test_partial_policy_update_cannot_bypass_50_percent_cap(): void
    {
        ['finance' => $finance] = $this->seedActors();

        // Set flat 6000 first (valid for flat)
        $this->actingAs($finance, 'sanctum')
            ->putJson('/api/v1/finance/policies', [
                'buyer_service_fee_type' => 'flat',
                'buyer_service_fee_value' => 6000,
            ])
            ->assertStatus(200);

        // Switching type to 'percent' without reducing value (6000 > 5000 bps) must fail 422
        $this->actingAs($finance, 'sanctum')
            ->putJson('/api/v1/finance/policies', [
                'buyer_service_fee_type' => 'percent',
            ])
            ->assertStatus(422);

        // Set valid percent (200 bps = 2%), then partial value update to 6000 bps must fail 422
        $this->actingAs($finance, 'sanctum')
            ->putJson('/api/v1/finance/policies', [
                'buyer_service_fee_type' => 'percent',
                'buyer_service_fee_value' => 200,
            ])
            ->assertStatus(200);

        $this->actingAs($finance, 'sanctum')
            ->putJson('/api/v1/finance/policies', [
                'buyer_service_fee_value' => 6000,
            ])
            ->assertStatus(422);
    }
}
