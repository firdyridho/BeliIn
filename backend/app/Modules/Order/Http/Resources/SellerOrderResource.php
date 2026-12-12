<?php

namespace App\Modules\Order\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SellerOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $parentOrder = $this->relationLoaded('order') ? $this->order : null;
        $shippingAddr = $parentOrder?->shipping_address_snapshot_json;

        return [
            'id' => $this->id,
            'order_id' => $this->order_id,
            'order_number' => $parentOrder?->order_number,
            'seller_order_number' => $this->seller_order_number,
            'store_id' => $this->store_id,
            'store_name' => $this->store?->name,
            'store' => $this->store ? [
                'id' => $this->store->id,
                'name' => $this->store->name,
                'city' => $this->store->city,
                'latitude' => $this->store->latitude,
                'longitude' => $this->store->longitude,
            ] : null,
            'subtotal_amount' => (int) $this->subtotal_amount,
            'discount_amount' => (int) $this->discount_amount,
            'shipping_amount' => (int) $this->shipping_amount,
            'shipping_service_code' => $this->shipping_service_code,
            'buyer_notes' => $this->buyer_notes,
            'commission_amount' => $this->commission_amount !== null ? (int) $this->commission_amount : null,
            'seller_status' => $this->seller_status,
            'status' => $this->seller_status,
            'total_amount' => (int) ($this->subtotal_amount + $this->shipping_amount - $this->discount_amount),
            'shipping_address' => $shippingAddr,
            'shipment' => $this->shipment ? [
                'id' => $this->shipment->id,
                'tracking_number' => $this->shipment->tracking_number,
                'status' => $this->shipment->status,
                'shipping_cost' => (int) $this->shipment->shipping_cost_amount,
                'origin' => $this->shipment->origin_snapshot_json,
                'destination' => $this->shipment->destination_snapshot_json,
                'courier_lat' => $this->shipment->courier_lat !== null ? (float) $this->shipment->courier_lat : null,
                'courier_lng' => $this->shipment->courier_lng !== null ? (float) $this->shipment->courier_lng : null,
                'courier_location_updated_at' => $this->shipment->courier_location_updated_at?->toISOString(),
                'delivery_proof_note' => $this->shipment->delivery_proof_note,
                'delivery_proof_image' => $this->shipment->delivery_proof_image,
                'provider' => $this->shipment->provider ? [
                    'id' => $this->shipment->provider->id,
                    'code' => $this->shipment->provider->code,
                    'name' => $this->shipment->provider->name,
                ] : null,
                'service' => $this->shipment->service ? [
                    'id' => $this->shipment->service->id,
                    'service_code' => $this->shipment->service->service_code,
                    'service_name' => $this->shipment->service->service_name,
                ] : null,
                'tracking_events' => $this->shipment->events->map(fn ($ev) => [
                    'id' => $ev->id,
                    'event_code' => $ev->event_code,
                    'status' => $ev->event_code,
                    'location' => $ev->location,
                    'description' => $ev->event_description,
                    'event_description' => $ev->event_description,
                    'event_at' => $ev->event_at?->toISOString(),
                    'event_time' => $ev->event_at?->toISOString(),
                ]),
                'events' => $this->shipment->events->map(fn ($ev) => [
                    'id' => $ev->id,
                    'event_code' => $ev->event_code,
                    'location' => $ev->location,
                    'description' => $ev->event_description,
                    'event_at' => $ev->event_at?->toISOString(),
                ]),
            ] : null,
            'items' => $this->items->map(fn ($item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'product_slug' => $item->product?->slug,
                'variant_id' => $item->product_variant_id,
                'name' => $item->product_name_snapshot,
                'variant_name' => $item->variant_name_snapshot,
                'sku' => $item->sku_snapshot,
                'unit_price' => (int) $item->unit_price_amount,
                'quantity' => (int) $item->quantity,
                'line_total' => (int) $item->line_total_amount,
                'review' => $item->relationLoaded('review') && $item->review ? [
                    'id' => $item->review->id,
                    'rating' => $item->review->rating,
                    'comment' => $item->review->comment,
                    'images' => $item->review->images_json ?? [],
                    'seller_reply' => $item->review->seller_reply,
                    'created_at' => $item->review->created_at?->toISOString(),
                ] : null,
            ]),
            'return_request' => $this->relationLoaded('returnRequest') && $this->returnRequest ? [
                'id' => $this->returnRequest->id,
                'return_number' => $this->returnRequest->return_number,
                'reason_code' => $this->returnRequest->reason_code,
                'reason_detail' => $this->returnRequest->reason_detail,
                'evidence_image' => $this->returnRequest->evidence_image,
                'refund_amount' => (int) $this->returnRequest->refund_amount,
                'status' => $this->returnRequest->status,
                'seller_note' => $this->returnRequest->seller_note,
                'finance_note' => $this->returnRequest->finance_note,
                'resolved_at' => $this->returnRequest->resolved_at?->toISOString(),
                'created_at' => $this->returnRequest->created_at?->toISOString(),
            ] : null,
            'accepted_at' => $this->accepted_at?->toISOString(),
            'shipped_at' => $this->shipped_at?->toISOString(),
            'completed_at' => $this->completed_at?->toISOString(),
            'cancelled_at' => $this->cancelled_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
