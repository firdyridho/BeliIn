<?php

namespace App\Modules\Payment\Services;

use App\Modules\Auth\Models\UserNotification;
use App\Modules\Inventory\Models\InventoryReservation;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Order\Models\Order;
use App\Modules\Payment\Contracts\PaymentGatewayInterface;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Payment\Models\Payment;
use App\Modules\Payment\Models\PaymentTransaction;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    public function __construct(
        protected PaymentGatewayInterface $gateway,
        protected InventoryService $inventoryService
    ) {}

    public function initiatePayment(Order $order, string $method = 'qris'): Payment
    {
        return DB::transaction(function () use ($order, $method) {
            $paymentData = $this->gateway->createPayment($order, $method);

            $payment = Payment::updateOrCreate(
                ['order_id' => $order->id],
                [
                    'provider' => $paymentData['provider'],
                    'provider_payment_id' => $paymentData['provider_payment_id'],
                    'snap_token' => $paymentData['snap_token'] ?? null,
                    'checkout_url' => $paymentData['payment_url'] ?? null,
                    'gateway_payload_json' => $paymentData['gateway_payload'] ?? null,
                    'payment_method' => $method,
                    'amount' => $order->total_amount,
                    'currency' => 'IDR',
                    'status' => 'pending',
                    'expires_at' => $paymentData['expires_at'],
                ]
            );

            return $payment;
        });
    }

    public function handleWebhook(Request $request, ?string $providerHint = null): array
    {
        $isMidtrans = $providerHint === 'midtrans' || $request->has('signature_key');
        $gateway = $isMidtrans
            ? app(MidtransPaymentGateway::class)
            : ($providerHint === 'simulated' ? app(SimulatedPaymentGateway::class) : $this->gateway);

        if (! $gateway->verifyWebhookSignature($request)) {
            throw new Exception('Invalid webhook signature', 403);
        }

        if ($isMidtrans) {
            /** @var MidtransPaymentGateway $gateway */
            $providerPaymentId = (string) $request->input('order_id');
            $providerTransactionId = (string) ($request->input('transaction_id') ?: $providerPaymentId.'-'.($request->input('transaction_status') ?? 'evt'));
            $status = $gateway->normalizeTransactionStatus(
                (string) $request->input('transaction_status', 'pending'),
                $request->input('fraud_status')
            );
            $amount = (int) round((float) $request->input('gross_amount', 0));
        } else {
            $providerPaymentId = $request->input('provider_payment_id');
            $providerTransactionId = $request->input('provider_transaction_id');
            $status = $request->input('status'); // paid, failed, expired
            $amount = (int) $request->input('amount');
        }

        return $this->processGatewayEvent($providerPaymentId, $providerTransactionId, $status, $amount, $request->all());
    }

    public function syncMidtransPayment(Payment $payment): Payment
    {
        if ($payment->provider !== 'midtrans' || $payment->status === 'paid') {
            return $payment;
        }

        $midtrans = app(MidtransPaymentGateway::class);
        $data = $midtrans->fetchTransactionStatus((string) $payment->provider_payment_id);
        if (! $data || empty($data['transaction_status'])) {
            return $payment;
        }

        $normalized = $midtrans->normalizeTransactionStatus(
            (string) $data['transaction_status'],
            $data['fraud_status'] ?? null
        );
        if ($normalized === 'pending') {
            return $payment;
        }

        $txnId = (string) ($data['transaction_id'] ?? $payment->provider_payment_id.'-SYNC');
        $amount = (int) round((float) ($data['gross_amount'] ?? $payment->amount));
        $this->processGatewayEvent((string) $payment->provider_payment_id, $txnId, $normalized, $amount, $data);

        return $payment->fresh();
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function processGatewayEvent(
        string $providerPaymentId,
        string $providerTransactionId,
        string $status,
        int $amount,
        array $payload
    ): array {
        return DB::transaction(function () use ($providerPaymentId, $providerTransactionId, $status, $amount, $payload) {
            // Idempotency check: if transaction already processed, return early
            $existingTxn = PaymentTransaction::where('provider_transaction_id', $providerTransactionId)->first();
            if ($existingTxn) {
                return ['duplicate' => true, 'message' => 'Transaction already processed'];
            }

            $payment = Payment::where('provider_payment_id', $providerPaymentId)->firstOrFail();
            $order = $payment->order;

            // Record transaction log
            PaymentTransaction::create([
                'payment_id' => $payment->id,
                'provider_transaction_id' => $providerTransactionId,
                'event_type' => "payment.{$status}",
                'amount' => $amount ?: $payment->amount,
                'status' => $status,
                'payload_json' => $payload,
                'processed_at' => now(),
            ]);

            if ($status === 'paid') {
                $payment->update([
                    'status' => 'paid',
                    'paid_at' => now(),
                ]);

                // Transition Order status: pending_payment -> processing
                $order->update(['order_status' => 'processing']);

                // Transition Seller Orders: pending -> accepted
                $order->sellerOrders()->update(['seller_status' => 'accepted', 'accepted_at' => now()]);

                // Commit stock reservations to sold
                $reservations = InventoryReservation::where('checkout_reference', $order->order_number)
                    ->where('status', 'active')
                    ->get();

                foreach ($reservations as $reservation) {
                    $this->inventoryService->commitReservation($reservation);
                }

                // Append-only Ledger Entry: Credit Platform account
                FinancialLedgerEntry::firstOrCreate(
                    ['idempotency_key' => "LEDGER-PAY-{$providerTransactionId}"],
                    [
                        'order_id' => $order->id,
                        'account_owner_type' => 'platform',
                        'account_owner_id' => 1,
                        'entry_type' => 'payment_received',
                        'direction' => 'credit',
                        'amount' => $amount ?: $payment->amount,
                        'currency' => 'IDR',
                        'created_at' => now(),
                    ]
                );

                UserNotification::notify(
                    $order->buyer_id,
                    'Pembayaran Berhasil Diterima',
                    "Pembayaran untuk {$order->order_number} lunas. Pesanan diteruskan ke toko untuk diproses.",
                    "/orders/{$order->id}",
                    'success'
                );

                $order->loadMissing('sellerOrders.store.seller');
                foreach ($order->sellerOrders as $so) {
                    $sellerUserId = $so->store?->seller?->user_id;
                    if ($sellerUserId) {
                        UserNotification::notify(
                            $sellerUserId,
                            'Pesanan Baru Siap Diproses',
                            "Pembeli telah melunasi pesanan {$so->seller_order_number}. Silakan kemas & kirim via AnterIn Express.",
                            '/seller/dashboard',
                            'order'
                        );
                    }
                }
            } elseif (in_array($status, ['failed', 'expired'])) {
                $payment->update(['status' => $status]);
                $order->update(['order_status' => 'cancelled', 'cancelled_at' => now()]);
                $order->sellerOrders()->update(['seller_status' => 'cancelled', 'cancelled_at' => now()]);

                // Release stock reservations back to available
                $reservations = InventoryReservation::where('checkout_reference', $order->order_number)
                    ->where('status', 'active')
                    ->get();

                foreach ($reservations as $reservation) {
                    $this->inventoryService->releaseReservation($reservation);
                }
            }

            return ['duplicate' => false, 'payment_status' => $status];
        });
    }
}
