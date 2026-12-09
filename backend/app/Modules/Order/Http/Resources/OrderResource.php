<?php

namespace App\Modules\Order\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_number' => $this->order_number,
            'buyer_id' => $this->buyer_id,
            'subtotal_amount' => (int) $this->subtotal_amount,
            'discount_amount' => (int) $this->discount_amount,
            'shipping_amount' => (int) $this->shipping_amount,
            'service_fee_amount' => (int) $this->service_fee_amount,
            'service_fee' => (int) $this->service_fee_amount,
            'total_amount' => (int) $this->total_amount,
            'currency' => $this->currency,
            'order_status' => $this->order_status,
            'status' => $this->order_status,
            'shipping_address' => $this->shipping_address_snapshot_json ? array_merge(
                $this->shipping_address_snapshot_json,
                [
                    'recipient_name' => $this->shipping_address_snapshot_json['recipient_name']
                        ?? $this->shipping_address_snapshot_json['receiver_name']
                        ?? null,
                    'receiver_name' => $this->shipping_address_snapshot_json['receiver_name']
                        ?? $this->shipping_address_snapshot_json['recipient_name']
                        ?? null,
                    'phone' => $this->shipping_address_snapshot_json['phone']
                        ?? $this->shipping_address_snapshot_json['phone_number']
                        ?? null,
                    'phone_number' => $this->shipping_address_snapshot_json['phone_number']
                        ?? $this->shipping_address_snapshot_json['phone']
                        ?? null,
                    'address_line' => $this->shipping_address_snapshot_json['address_line']
                        ?? $this->shipping_address_snapshot_json['full_address']
                        ?? null,
                    'full_address' => $this->shipping_address_snapshot_json['full_address']
                        ?? $this->shipping_address_snapshot_json['address_line']
                        ?? null,
                ]
            ) : null,
            'payment' => $this->payment ? [
                'id' => $this->payment->id,
                'payment_reference' => $this->payment->provider_payment_id ?? $this->payment->payment_reference,
                'channel' => strtoupper((string) ($this->payment->payment_method ?? $this->payment->channel ?? 'qris')),
                'payment_method' => $this->payment->payment_method,
                'amount' => (int) $this->payment->amount,
                'status' => $this->payment->status,
                'expires_at' => $this->payment->expires_at?->toISOString(),
                'paid_at' => $this->payment->paid_at?->toISOString(),
            ] : null,
            'placed_at' => $this->placed_at?->toISOString(),
            'cancelled_at' => $this->cancelled_at?->toISOString(),
            'seller_orders' => SellerOrderResource::collection($this->whenLoaded('sellerOrders')),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
