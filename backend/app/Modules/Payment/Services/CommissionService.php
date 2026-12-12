<?php

namespace App\Modules\Payment\Services;

use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\CommissionRule;
use App\Modules\Payment\Models\FinancialAdjustment;
use App\Modules\Seller\Models\Seller;
use Carbon\Carbon;

class CommissionService
{
    public const DEFAULT_RATE_BASIS_POINTS = 500; // 5.00%

    public const PAID_SELLER_STATUSES = [
        'accepted',
        'processing',
        'ready_to_ship',
        'shipped',
        'delivered',
        'completed',
    ];

    public const SETTLED_SELLER_STATUSES = [
        'delivered',
        'completed',
    ];

    public function __construct(
        protected FinancialPolicyService $policyService
    ) {}

    /**
     * Resolve the applicable commission rule for a store/category according to active commission_mode.
     *
     * @return array{rule_id: ?int, name: string, scope_type: string, rate_basis_points: int, fixed_amount: int}
     */
    public function resolveRuleForProduct(int $storeId, ?int $categoryId, ?Carbon $at = null): array
    {
        $now = $at ?? now();
        $policy = $this->policyService->getActivePolicy();

        if ($policy->commission_mode === 'custom') {
            if ($storeRule = $this->findActiveRule('store', $now, storeId: $storeId)) {
                return $this->formatRule($storeRule);
            }

            if ($categoryId !== null && ($categoryRule = $this->findActiveRule('category', $now, categoryId: $categoryId))) {
                return $this->formatRule($categoryRule);
            }
        }

        if ($globalRule = $this->findActiveRule('global', $now)) {
            return $this->formatRule($globalRule);
        }

        return [
            'rule_id' => null,
            'name' => 'Komisi Global Default (5%)',
            'scope_type' => 'global',
            'rate_basis_points' => self::DEFAULT_RATE_BASIS_POINTS,
            'fixed_amount' => 0,
        ];
    }

    /**
     * Compute integer IDR commission for a line item using a resolved rule.
     */
    public function computeItemCommission(int $lineTotal, int $quantity, array $rule): int
    {
        $ratePart = (int) round(max(0, $lineTotal) * ((int) $rule['rate_basis_points']) / 10000);
        $fixedPart = max(0, $quantity) * ((int) ($rule['fixed_amount'] ?? 0));

        return max(0, $ratePart + $fixedPart);
    }

    /**
     * Return stored snapshot commission for a SellerOrder, falling back to 5% only on legacy orders.
     */
    public function computeSellerOrderCommission(SellerOrder $sellerOrder): int
    {
        if ($sellerOrder->commission_amount !== null) {
            return (int) $sellerOrder->commission_amount;
        }

        $gross = max(0, (int) $sellerOrder->subtotal_amount - (int) $sellerOrder->discount_amount);

        return (int) round($gross * (self::DEFAULT_RATE_BASIS_POINTS / 10000));
    }

    /**
     * Return active global commission rate as a decimal fraction (e.g. 0.05) for UI display.
     */
    public function getActiveGlobalRateDecimal(): float
    {
        $rule = $this->findActiveRule('global', now());
        $bps = $rule ? (int) $rule->rate_basis_points : self::DEFAULT_RATE_BASIS_POINTS;

        return $bps / 10000;
    }

    /**
     * Compute seller revenue, commission, adjustments, withdrawals, and available balance.
     *
     * @return array<string, mixed>
     */
    public function computeSellerFinancials(Seller $seller): array
    {
        $orders = $seller->store
            ? SellerOrder::where('store_id', $seller->store->id)
                ->whereIn('seller_status', self::PAID_SELLER_STATUSES)
                ->latest()
                ->get()
            : collect();

        $grossRevenue = (int) $orders->sum(
            fn (SellerOrder $o) => max(0, $o->subtotal_amount - $o->discount_amount)
        );
        $platformCommission = (int) $orders->sum(
            fn (SellerOrder $o) => $this->computeSellerOrderCommission($o)
        );
        $netProfit = max(0, $grossRevenue - $platformCommission);

        $settledOrders = $orders->filter(
            fn (SellerOrder $o) => in_array($o->seller_status, self::SETTLED_SELLER_STATUSES, true)
        );
        $settledGross = (int) $settledOrders->sum(
            fn (SellerOrder $o) => max(0, $o->subtotal_amount - $o->discount_amount)
        );
        $settledCommission = (int) $settledOrders->sum(
            fn (SellerOrder $o) => $this->computeSellerOrderCommission($o)
        );
        $settledNet = max(0, $settledGross - $settledCommission);

        $pendingBalance = max(0, $netProfit - $settledNet);

        $adjustments = FinancialAdjustment::where('account_owner_type', 'seller')
            ->where('account_owner_id', $seller->id)
            ->latest('id')
            ->get();

        $adjustmentsNet = (int) $adjustments->sum(
            fn (FinancialAdjustment $adj) => $adj->direction === 'credit' ? (int) $adj->amount : -(int) $adj->amount
        );

        $totalWithdrawn = (int) $seller->payouts()
            ->whereIn('status', ['pending', 'completed'])
            ->sum('amount');

        $availableBalance = max(0, $settledNet + $adjustmentsNet - $totalWithdrawn);

        return [
            'orders' => $orders,
            'adjustments' => $adjustments,
            'adjustments_net' => $adjustmentsNet,
            'gross_revenue' => $grossRevenue,
            'platform_commission' => $platformCommission,
            'net_profit' => $netProfit,
            'settled_net' => $settledNet,
            'pending_balance' => $pendingBalance,
            'total_withdrawn' => $totalWithdrawn,
            'available_balance' => $availableBalance,
        ];
    }

    private function findActiveRule(string $scopeType, Carbon $at, ?int $categoryId = null, ?int $storeId = null): ?CommissionRule
    {
        $query = CommissionRule::query()
            ->where('scope_type', $scopeType)
            ->where('status', 'active')
            ->where(function ($q) use ($at) {
                $q->whereNull('effective_from')->orWhere('effective_from', '<=', $at);
            })
            ->where(function ($q) use ($at) {
                $q->whereNull('effective_until')->orWhere('effective_until', '>=', $at);
            });

        if ($scopeType === 'category') {
            $query->where('category_id', $categoryId);
        } elseif ($scopeType === 'store') {
            $query->where('store_id', $storeId);
        }

        return $query
            ->orderByDesc('priority')
            ->orderByDesc('id')
            ->first();
    }

    /**
     * @return array{rule_id: int, name: string, scope_type: string, rate_basis_points: int, fixed_amount: int}
     */
    private function formatRule(CommissionRule $rule): array
    {
        return [
            'rule_id' => $rule->id,
            'name' => $rule->name,
            'scope_type' => $rule->scope_type,
            'rate_basis_points' => (int) $rule->rate_basis_points,
            'fixed_amount' => (int) $rule->fixed_amount,
        ];
    }
}
