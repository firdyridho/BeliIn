<?php

namespace App\Modules\Order\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Order\Http\Requests\CheckoutRequest;
use App\Modules\Order\Http\Resources\OrderResource;
use App\Modules\Order\Http\Resources\SellerOrderResource;
use App\Modules\Order\Services\CheckoutService;
use App\Modules\Payment\Services\FinancialPolicyService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class CheckoutController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected CheckoutService $checkoutService,
        protected ?FinancialPolicyService $policyService = null
    ) {
        $this->policyService ??= app(FinancialPolicyService::class);
    }

    public function feePolicy(): JsonResponse
    {
        $policy = $this->policyService->getActivePolicy();

        return $this->successResponse([
            'commission_mode' => $policy->commission_mode,
            'buyer_service_fee_type' => $policy->buyer_service_fee_type,
            'buyer_service_fee_value' => (int) $policy->buyer_service_fee_value,
            'buyer_service_fee_max' => $policy->buyer_service_fee_max !== null ? (int) $policy->buyer_service_fee_max : null,
            'reservation_ttl_minutes' => (int) $policy->reservation_ttl_minutes,
        ], 'Checkout fee policy retrieved');
    }

    public function checkout(CheckoutRequest $request): JsonResponse
    {
        try {
            $order = $this->checkoutService->checkout(
                buyer: $request->user(),
                data: $request->validated()
            );
        } catch (\Throwable $e) {
            $status = ($e->getCode() >= 400 && $e->getCode() < 500) ? (int) $e->getCode() : 422;

            return $this->errorResponse($e->getMessage(), $status);
        }

        $payment = app(\App\Modules\Payment\Services\PaymentService::class)->initiatePayment($order, 'qris');
        $order->setRelation('payment', $payment);

        return $this->successResponse([
            'order' => new OrderResource($order),
            'seller_orders' => SellerOrderResource::collection($order->sellerOrders),
            'payment' => [
                'id' => $payment->id,
                'payment_reference' => $payment->provider_payment_id,
                'channel' => $payment->payment_method,
                'amount' => (int) $payment->amount,
                'status' => $payment->status,
                'expires_at' => $payment->expires_at?->toISOString(),
            ],
        ], 'Checkout successful, order placed', 201);
    }
}
