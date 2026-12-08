<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SellerFinanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_seller_must_add_card_before_requesting_payout_and_can_withdraw_profit(): void
    {
        $buyer = User::factory()->create();
        $sellerUser = User::factory()->create();
        $seller = Seller::create([
            'user_id' => $sellerUser->id,
            'status' => 'verified',
            'verified_at' => now(),
        ]);
        $store = Store::create([
            'seller_id' => $seller->id,
            'name' => 'Toko Sukses',
            'slug' => 'toko-sukses',
            'status' => 'active',
        ]);

        $order = Order::create([
            'order_number' => 'ORD-TEST-001',
            'buyer_id' => $buyer->id,
            'shipping_address_snapshot_json' => ['city' => 'Jakarta'],
            'subtotal_amount' => 200000,
            'shipping_amount' => 15000,
            'service_fee_amount' => 2000,
            'total_amount' => 217000,
            'order_status' => 'completed',
        ]);

        // Delivered order: 200.000 gross -> 10.000 commission (5%) -> 190.000 net profit
        SellerOrder::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'seller_order_number' => 'SO-TEST-001',
            'subtotal_amount' => 200000,
            'discount_amount' => 0,
            'shipping_amount' => 15000,
            'seller_status' => 'delivered',
            'completed_at' => now(),
        ]);

        // 1. Check summary before adding card
        $summaryRes = $this->actingAs($sellerUser, 'sanctum')
            ->getJson('/api/v1/seller/finance/summary');

        $summaryRes->assertStatus(200)
            ->assertJsonPath('data.summary.gross_revenue', 200000)
            ->assertJsonPath('data.summary.platform_commission', 10000)
            ->assertJsonPath('data.summary.net_profit', 190000)
            ->assertJsonPath('data.summary.available_balance', 190000)
            ->assertJsonPath('data.summary.has_payout_account', false);

        // 2. Trying to withdraw without card must fail (NO_PAYOUT_ACCOUNT)
        $failWithdraw = $this->actingAs($sellerUser, 'sanctum')
            ->postJson('/api/v1/seller/payouts', [
                'payout_account_id' => 1,
                'amount' => 100000,
            ]);

        $failWithdraw->assertStatus(422)
            ->assertJsonPath('error.code', 'NO_PAYOUT_ACCOUNT');

        // 3. Add a payout card
        $cardRes = $this->actingAs($sellerUser, 'sanctum')
            ->postJson('/api/v1/seller/payout-accounts', [
                'account_type' => 'card',
                'provider_name' => 'BCA',
                'holder_name' => 'HENDRO WIJAYA',
                'account_number' => '4532019988774356',
                'expiry_month' => '09',
                'expiry_year' => '29',
                'card_theme' => 'blue',
            ]);

        $cardRes->assertStatus(201)
            ->assertJsonPath('data.account_number_masked', '**** **** **** 4356')
            ->assertJsonPath('data.is_default', true);

        $accountId = $cardRes->json('data.id');

        // 4. Withdraw 100.000
        $withdrawRes = $this->actingAs($sellerUser, 'sanctum')
            ->postJson('/api/v1/seller/payouts', [
                'payout_account_id' => $accountId,
                'amount' => 100000,
                'notes' => 'Tarik keuntungan minggu 1',
            ]);

        $withdrawRes->assertStatus(201)
            ->assertJsonPath('data.amount', 100000)
            ->assertJsonPath('data.status', 'completed');

        // 5. Verify remaining available balance is 90.000 and ledger entry exists
        $afterRes = $this->actingAs($sellerUser, 'sanctum')
            ->getJson('/api/v1/seller/finance/summary');

        $afterRes->assertStatus(200)
            ->assertJsonPath('data.summary.available_balance', 90000)
            ->assertJsonPath('data.summary.total_withdrawn', 100000)
            ->assertJsonPath('data.summary.has_payout_account', true);

        $this->assertDatabaseHas('financial_ledger_entries', [
            'account_owner_type' => 'seller',
            'account_owner_id' => $seller->id,
            'entry_type' => 'seller_payout',
            'direction' => 'debit',
            'amount' => 100000,
        ]);
    }
}
