<?php

namespace App\Modules\Payment\Services;

use App\Modules\Order\Models\Order;
use App\Modules\Payment\Contracts\PaymentGatewayInterface;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class MidtransPaymentGateway implements PaymentGatewayInterface
{
    public function serverKey(): string
    {
        return (string) config('services.midtrans.server_key', '');
    }

    public function clientKey(): string
    {
        return (string) config('services.midtrans.client_key', '');
    }

    public function isProduction(): bool
    {
        return (bool) config('services.midtrans.is_production', false);
    }

    public function snapUrl(): string
    {
        return $this->isProduction()
            ? 'https://app.midtrans.com/snap/v1/transactions'
            : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
    }

    public function snapScriptUrl(): string
    {
        return $this->isProduction()
            ? 'https://app.midtrans.com/snap/snap.js'
            : 'https://app.sandbox.midtrans.com/snap/snap.js';
    }

    public function apiBaseUrl(): string
    {
        return $this->isProduction()
            ? 'https://api.midtrans.com/v2'
            : 'https://api.sandbox.midtrans.com/v2';
    }

    public function createPayment(Order $order, string $method): array
    {
        $serverKey = $this->serverKey();
        if ($serverKey === '') {
            throw new Exception('MIDTRANS_SERVER_KEY belum dikonfigurasi.', 500);
        }

        $order->loadMissing(['buyer', 'sellerOrders.items']);
        $providerPaymentId = 'BELIIN-'.$order->order_number.'-'.strtoupper(Str::random(4));
        $expiresAt = now()->addMinutes(30);

        $enabledPayments = match ($method) {
            'midtrans_qris', 'qris' => ['other_qris', 'gopay', 'shopeepay'],
            'midtrans_va', 'va' => ['bca_va', 'bni_va', 'bri_va', 'permata_va', 'echannel', 'cimb_va'],
            'midtrans_ewallet' => ['gopay', 'shopeepay', 'dana'],
            'midtrans_card' => ['credit_card'],
            default => null,
        };

        $payload = [
            'transaction_details' => [
                'order_id' => $providerPaymentId,
                'gross_amount' => (int) $order->total_amount,
            ],
            'customer_details' => [
                'first_name' => $order->buyer?->name ?? 'Pembeli BeliIn',
                'email' => $order->buyer?->email ?? 'buyer@beliin.test',
                'phone' => $order->buyer?->phone ?? '',
            ],
            'expiry' => [
                'unit' => 'minute',
                'duration' => 30,
            ],
        ];

        if ($enabledPayments !== null) {
            $payload['enabled_payments'] = $enabledPayments;
        }

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->timeout(15)
            ->post($this->snapUrl(), $payload);

        if (! $response->successful()) {
            $errMsg = $response->json('error_messages.0') ?? $response->body();
            throw new Exception("Gagal membuat transaksi Midtrans Snap: {$errMsg}", 502);
        }

        $body = $response->json();

        return [
            'provider' => 'midtrans',
            'provider_payment_id' => $providerPaymentId,
            'payment_method' => $method,
            'snap_token' => $body['token'] ?? null,
            'payment_url' => $body['redirect_url'] ?? null,
            'gateway_payload' => $body,
            'expires_at' => $expiresAt,
        ];
    }

    public function verifyWebhookSignature(Request $request): bool
    {
        $serverKey = $this->serverKey();
        if ($serverKey === '') {
            return false;
        }

        $orderId = (string) $request->input('order_id', '');
        $statusCode = (string) $request->input('status_code', '');
        $grossAmount = (string) $request->input('gross_amount', '');
        $signatureKey = (string) $request->input('signature_key', '');

        if ($orderId === '' || $statusCode === '' || $grossAmount === '' || $signatureKey === '') {
            return false;
        }

        $expected = hash('sha512', $orderId.$statusCode.$grossAmount.$serverKey);

        return hash_equals($expected, $signatureKey);
    }

    public function normalizeTransactionStatus(string $transactionStatus, ?string $fraudStatus = null): string
    {
        return match ($transactionStatus) {
            'settlement' => 'paid',
            'capture' => $fraudStatus === 'challenge' ? 'pending' : 'paid',
            'expire' => 'expired',
            'cancel', 'deny', 'failure' => 'failed',
            default => 'pending',
        };
    }

    public function fetchTransactionStatus(string $providerPaymentId): ?array
    {
        $serverKey = $this->serverKey();
        if ($serverKey === '') {
            return null;
        }

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->timeout(15)
            ->get($this->apiBaseUrl()."/{$providerPaymentId}/status");

        if (! $response->successful()) {
            return null;
        }

        return $response->json();
    }
}
