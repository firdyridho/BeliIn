<?php

namespace App\Modules\Shipping\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ShipmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'shipment_type' => $this->shipment_type ?? 'marketplace',
            'tracking_number' => $this->tracking_number,
            'seller_order_number' => $this->sellerOrder?->seller_order_number,
            'store_name' => $this->sellerOrder?->store?->name ?? ($this->origin_snapshot_json['store_name'] ?? 'Loket AnterIn Express'),
            'provider_name' => $this->provider?->name,
            'service_name' => $this->service?->service_name,
            'service_code' => $this->service?->service_code,
            'status' => $this->status,
            'origin' => $this->origin_snapshot_json,
            'destination' => $this->destination_snapshot_json,
            'shipping_cost' => (int) $this->shipping_cost_amount,
            'walk_in_payment_status' => $this->walk_in_payment_status,
            'weight_gram' => (int) $this->weight_gram,
            'package_notes' => $this->package_notes,
            'courier' => $this->whenLoaded('courier', fn () => $this->courier ? [
                'id' => $this->courier->id,
                'name' => $this->courier->name,
                'phone' => $this->courier->phone,
            ] : null),
            'courier_lat' => $this->courier_lat !== null ? (float) $this->courier_lat : null,
            'courier_lng' => $this->courier_lng !== null ? (float) $this->courier_lng : null,
            'courier_location_updated_at' => $this->courier_location_updated_at?->toISOString(),
            'assigned_at' => $this->assigned_at?->toISOString(),
            'shipped_at' => $this->shipped_at?->toISOString(),
            'delivered_at' => $this->delivered_at?->toISOString(),
            'delivery_proof_note' => $this->delivery_proof_note,
            'delivery_proof_image' => $this->delivery_proof_image,
            'created_at' => $this->created_at?->toISOString(),
            'events' => $this->events->map(fn ($e) => [
                'event_code' => $e->event_code,
                'description' => $e->event_description,
                'location' => $e->location,
                'event_at' => $e->event_at?->toISOString(),
            ]),
        ];
    }
}
