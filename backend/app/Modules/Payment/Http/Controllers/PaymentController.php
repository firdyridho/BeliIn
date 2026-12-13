<?php

namespace App\Modules\Payment\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Order\Models\Order;
use App\Modules\Payment\Models\Payment;
use App\Modules\Payment\Services\MidtransPaymentGateway;
use App\Modules\Payment\Services\PaymentService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PaymentController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected PaymentService $paymentService
    ) {}

    public function initiate(Request $request, int $orderId): JsonResponse
    {
        $order = Order::where('buyer_id', $request->user()->id)->findOrFail($orderId);
        $method = $request->input('payment_method', 'qris');

        $payment = $this->paymentService->initiatePayment($order, $method);

        return $this->successResponse($payment, 'Payment initiated');
    }

    public function show(Request $request, string $idOrRef): JsonResponse
    {
        $query = Payment::with('order');
        if (is_numeric($idOrRef)) {
            $payment = $query->where('order_id', (int) $idOrRef)->orWhere('id', (int) $idOrRef)->first();
        } else {
            $payment = $query->where('provider_payment_id', $idOrRef)->first();
        }

        if (! $payment) {
            return $this->errorResponse('Data pembayaran tidak ditemukan', 404);
        }

        $midtrans = app(MidtransPaymentGateway::class);

        return $this->successResponse([
            'id' => $payment->id,
            'order_id' => $payment->order_id,
            'provider' => $payment->provider,
            'payment_reference' => $payment->provider_payment_id,
            'payment_method' => $payment->payment_method,
            'channel' => strtoupper($payment->payment_method),
            'amount' => (int) $payment->amount,
            'status' => $payment->status === 'paid' ? 'settled' : $payment->status,
            'snap_token' => $payment->snap_token,
            'checkout_url' => $payment->checkout_url,
            'midtrans_client_key' => $payment->provider === 'midtrans' ? $midtrans->clientKey() : null,
            'midtrans_snap_url' => $payment->provider === 'midtrans' ? $midtrans->snapScriptUrl() : null,
            'qr_code' => $payment->provider === 'simulated'
                ? "00020101021226590014ID.LINKAJA.WWW0118{$payment->provider_payment_id}5802ID5303360540{$payment->amount}"
                : null,
            'va_number' => $payment->provider === 'simulated'
                ? '8808'.str_pad((string) $payment->order_id, 10, '0', STR_PAD_LEFT)
                : null,
            'expires_at' => $payment->expires_at?->toISOString(),
            'paid_at' => $payment->paid_at?->toISOString(),
        ], 'Payment status retrieved');
    }

    public function syncStatus(Request $request, string $idOrRef): JsonResponse
    {
        $query = Payment::with('order');
        if (is_numeric($idOrRef)) {
            $payment = $query->where('order_id', (int) $idOrRef)->orWhere('id', (int) $idOrRef)->first();
        } else {
            $payment = $query->where('provider_payment_id', $idOrRef)->first();
        }

        if (! $payment) {
            return $this->errorResponse('Data pembayaran tidak ditemukan', 404);
        }

        $this->paymentService->syncMidtransPayment($payment);

        return $this->show($request, $idOrRef);
    }

    public function simulatePay(Request $request, string $idOrRef): JsonResponse
    {
        $payment = is_numeric($idOrRef)
            ? Payment::where('order_id', (int) $idOrRef)->orWhere('id', (int) $idOrRef)->first()
            : Payment::where('provider_payment_id', $idOrRef)->first();

        if (! $payment) {
            return $this->errorResponse('Data pembayaran tidak ditemukan', 404);
        }

        $sig = hash_hmac('sha256', "{$payment->provider_payment_id}:paid:{$payment->amount}", config('app.key'));
        $webhookRequest = Request::create('/api/v1/webhooks/payment/simulated', 'POST', [
            'provider_payment_id' => $payment->provider_payment_id,
            'provider_transaction_id' => 'TXN-'.strtoupper(Str::random(12)),
            'status' => 'paid',
            'amount' => $payment->amount,
            'signature' => $sig,
        ]);

        $this->paymentService->handleWebhook($webhookRequest, 'simulated');

        return $this->show($request, $idOrRef);
    }
}
