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

        $paymentMethod = (string) ($request->input('payment_method') ?: 'midtrans_qris');

        if ($paymentMethod === 'cod') {
            $payment = \App\Modules\Payment\Models\Payment::updateOrCreate(
                ['order_id' => $order->id],
                [
                    'provider' => 'cod',
                    'provider_payment_id' => 'BELIIN-COD-'.$order->order_number,
                    'payment_method' => 'cod',
                    'amount' => $order->total_amount,
                    'currency' => 'IDR',
                    'status' => 'pending',
                    'expires_at' => null,
                ]
            );

            $order->update(['order_status' => 'processing']);
            $order->sellerOrders()->update(['seller_status' => 'accepted', 'accepted_at' => now()]);

            $inventoryService = app(\App\Modules\Inventory\Services\InventoryService::class);
            $reservations = \App\Modules\Inventory\Models\InventoryReservation::where('checkout_reference', $order->order_number)
                ->where('status', 'active')
                ->get();
            foreach ($reservations as $reservation) {
                $inventoryService->commitReservation($reservation);
            }

            $order->loadMissing('sellerOrders.store.seller');
            foreach ($order->sellerOrders as $so) {
                $sellerUserId = $so->store?->seller?->user_id;
                if ($sellerUserId) {
                    \App\Modules\Auth\Models\UserNotification::notify(
                        $sellerUserId,
                        'Pesanan COD Baru Siap Diproses',
                        "Pesanan COD {$so->seller_order_number} telah dikonfirmasi. Segera kemas & kirim via AnterIn Express.",
                        '/seller/dashboard',
                        'order'
                    );
                }
            }
        } else {
            $payment = app(\App\Modules\Payment\Services\PaymentService::class)->initiatePayment($order, $paymentMethod);
        }

        $order->setRelation('payment', $payment);

        return $this->successResponse([
            'order' => new OrderResource($order),
            'seller_orders' => SellerOrderResource::collection($order->sellerOrders),
            'payment' => [
                'id' => $payment->id,
                'provider' => $payment->provider,
                'payment_reference' => $payment->provider_payment_id,
                'channel' => $payment->payment_method,
                'amount' => (int) $payment->amount,
                'status' => $payment->status,
                'expires_at' => $payment->expires_at?->toISOString(),
            ],
        ], 'Checkout successful, order placed', 201);
    }
}
