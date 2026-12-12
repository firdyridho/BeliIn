<?php

namespace App\Modules\Payment\Services;

use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\CommissionRule;
use Carbon\Carbon;

class CommissionService
{
    public const DEFAULT_RATE_BASIS_POINTS = 500; // 5.00%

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
