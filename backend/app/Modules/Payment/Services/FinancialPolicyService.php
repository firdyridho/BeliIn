<?php

namespace App\Modules\Payment\Services;

use App\Modules\Payment\Models\FinancialPolicy;

class FinancialPolicyService
{
    public const DEFAULT_COMMISSION_MODE = 'global';
    public const DEFAULT_BUYER_SERVICE_FEE_TYPE = 'flat';
    public const DEFAULT_BUYER_SERVICE_FEE_VALUE = 1000;
    public const DEFAULT_SELLER_PAYOUT_FEE_TYPE = 'flat';
    public const DEFAULT_SELLER_PAYOUT_FEE_VALUE = 0;
    public const DEFAULT_MIN_PAYOUT_AMOUNT = 10000;
    public const DEFAULT_PAYOUT_AUTO_APPROVE = true;
    public const DEFAULT_RESERVATION_TTL_MINUTES = 15;

    /**
     * Return the active platform financial policy, or an unsaved default policy when unconfigured.
     */
    public function getActivePolicy(): FinancialPolicy
    {
        $policy = FinancialPolicy::query()->latest('id')->first();

        if ($policy) {
            return $policy;
        }

        return new FinancialPolicy([
            'commission_mode' => self::DEFAULT_COMMISSION_MODE,
            'buyer_service_fee_type' => self::DEFAULT_BUYER_SERVICE_FEE_TYPE,
            'buyer_service_fee_value' => self::DEFAULT_BUYER_SERVICE_FEE_VALUE,
            'buyer_service_fee_max' => null,
            'seller_payout_fee_type' => self::DEFAULT_SELLER_PAYOUT_FEE_TYPE,
            'seller_payout_fee_value' => self::DEFAULT_SELLER_PAYOUT_FEE_VALUE,
            'min_payout_amount' => self::DEFAULT_MIN_PAYOUT_AMOUNT,
            'payout_auto_approve' => self::DEFAULT_PAYOUT_AUTO_APPROVE,
            'reservation_ttl_minutes' => self::DEFAULT_RESERVATION_TTL_MINUTES,
        ]);
    }

    /**
     * Persist updated policy fields on the active policy record (or create the initial record).
     */
    public function updatePolicy(array $data, int $actorId): FinancialPolicy
    {
        $current = $this->getActivePolicy();

        $payload = [
            'commission_mode' => $data['commission_mode'] ?? $current->commission_mode ?? self::DEFAULT_COMMISSION_MODE,
            'buyer_service_fee_type' => $data['buyer_service_fee_type'] ?? $current->buyer_service_fee_type ?? self::DEFAULT_BUYER_SERVICE_FEE_TYPE,
            'buyer_service_fee_value' => array_key_exists('buyer_service_fee_value', $data)
                ? (int) $data['buyer_service_fee_value']
                : (int) ($current->buyer_service_fee_value ?? self::DEFAULT_BUYER_SERVICE_FEE_VALUE),
            'buyer_service_fee_max' => array_key_exists('buyer_service_fee_max', $data)
                ? ($data['buyer_service_fee_max'] !== null ? (int) $data['buyer_service_fee_max'] : null)
                : $current->buyer_service_fee_max,
            'seller_payout_fee_type' => $data['seller_payout_fee_type'] ?? $current->seller_payout_fee_type ?? self::DEFAULT_SELLER_PAYOUT_FEE_TYPE,
            'seller_payout_fee_value' => array_key_exists('seller_payout_fee_value', $data)
                ? (int) $data['seller_payout_fee_value']
                : (int) ($current->seller_payout_fee_value ?? self::DEFAULT_SELLER_PAYOUT_FEE_VALUE),
            'min_payout_amount' => array_key_exists('min_payout_amount', $data)
                ? (int) $data['min_payout_amount']
                : (int) ($current->min_payout_amount ?? self::DEFAULT_MIN_PAYOUT_AMOUNT),
            'payout_auto_approve' => array_key_exists('payout_auto_approve', $data)
                ? (bool) $data['payout_auto_approve']
                : (bool) ($current->payout_auto_approve ?? self::DEFAULT_PAYOUT_AUTO_APPROVE),
            'reservation_ttl_minutes' => array_key_exists('reservation_ttl_minutes', $data)
                ? (int) $data['reservation_ttl_minutes']
                : (int) ($current->reservation_ttl_minutes ?? self::DEFAULT_RESERVATION_TTL_MINUTES),
            'notes' => array_key_exists('notes', $data) ? $data['notes'] : $current->notes,
            'updated_by' => $actorId,
        ];

        if ($current->exists) {
            $current->update($payload);

            return $current->fresh();
        }

        return FinancialPolicy::create($payload);
    }

    /**
     * Calculate buyer platform service fee in IDR from subtotal after discount.
     */
    public function calculateBuyerServiceFee(int $subtotalAfterDiscount, ?FinancialPolicy $policy = null): int
    {
        $policy ??= $this->getActivePolicy();

        return $this->computeTypedFee(
            baseAmount: max(0, $subtotalAfterDiscount),
            type: (string) $policy->buyer_service_fee_type,
            value: (int) $policy->buyer_service_fee_value,
            maxCap: $policy->buyer_service_fee_max !== null ? (int) $policy->buyer_service_fee_max : null
        );
    }

    /**
     * Calculate seller payout admin fee in IDR, safely clamped to gross payout amount.
     */
    public function calculateSellerPayoutFee(int $grossPayoutAmount, ?FinancialPolicy $policy = null): int
    {
        $policy ??= $this->getActivePolicy();
        $gross = max(0, $grossPayoutAmount);

        $fee = $this->computeTypedFee(
            baseAmount: $gross,
            type: (string) $policy->seller_payout_fee_type,
            value: (int) $policy->seller_payout_fee_value,
            maxCap: null
        );

        return min($gross, $fee);
    }

    private function computeTypedFee(int $baseAmount, string $type, int $value, ?int $maxCap): int
    {
        if ($value <= 0) {
            return 0;
        }

        $fee = $type === 'percent'
            ? (int) round($baseAmount * $value / 10000)
            : $value;

        if ($type === 'percent' && $maxCap !== null && $maxCap > 0) {
            $fee = min($fee, $maxCap);
        }

        return max(0, $fee);
    }
}
