<?php

namespace App\Modules\Shipping\Services;

use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Shipping\Contracts\ShippingProviderInterface;
use App\Modules\Shipping\Models\Shipment;
use App\Modules\Shipping\Models\ShipmentTrackingEvent;
use App\Modules\Shipping\Models\ShippingService;
use Illuminate\Support\Facades\DB;

class ShippingManager
{
    public function getProvider(string $code): ShippingProviderInterface
    {
        return match ($code) {
            'anterin' => app(AnterInShippingProvider::class),
            default => app(AnterInShippingProvider::class),
        };
    }

    public function calculateAllRates(
        string $originCity,
        string $destinationCity,
        int $weightGram,
        ?float $originLat = null,
        ?float $originLng = null,
        ?float $destinationLat = null,
        ?float $destinationLng = null
    ): array {
        $services = ShippingService::with('provider')->where('is_active', true)->get();
        $rates = [];

        foreach ($services as $service) {
            $provider = $this->getProvider($service->provider->code);
            if ($provider instanceof AnterInShippingProvider) {
                $rates[] = $provider->calculateRateWithCoords(
                    $originCity,
                    $destinationCity,
                    $weightGram,
                    $service,
                    $originLat,
                    $originLng,
                    $destinationLat,
                    $destinationLng
                );
            } else {
                $rates[] = $provider->calculateRate($originCity, $destinationCity, $weightGram, $service);
            }
        }

        return $rates;
    }

    public function createShipmentForOrder(SellerOrder $sellerOrder, int $shippingServiceId): Shipment
    {
        return DB::transaction(function () use ($sellerOrder, $shippingServiceId) {
            if ($sellerOrder->shipment) {
                return $sellerOrder->shipment;
            }

            $sellerOrder->loadMissing(['store', 'order', 'items']);
            $service = ShippingService::with('provider')->findOrFail($shippingServiceId);
            $provider = $this->getProvider($service->provider->code);
            $shipmentData = $provider->createShipment($sellerOrder, $service);

            $parentOrder = $sellerOrder->order;
            $store = $sellerOrder->store;
            $destination = $parentOrder->shipping_address_snapshot_json ?? [];
            $originCity = $store?->city ?: 'Jakarta Selatan';
            $origin = [
                'store_name' => $store?->name ?? 'Toko BeliIn',
                'city' => $originCity,
                'province' => $store?->province,
                'address_line' => $store?->address_line,
                'latitude' => $store?->latitude ? (float) $store->latitude : null,
                'longitude' => $store?->longitude ? (float) $store->longitude : null,
            ];

            $totalWeight = max(100, (int) $sellerOrder->items->sum(fn ($item) => ($item->weight_snapshot_gram ?? 250) * $item->quantity));

            $shipment = Shipment::create([
                'shipment_type' => 'marketplace',
                'seller_order_id' => $sellerOrder->id,
                'shipping_provider_id' => $service->shipping_provider_id,
                'shipping_service_id' => $service->id,
                'tracking_number' => $shipmentData['tracking_number'],
                'status' => 'pending_pickup',
                'origin_snapshot_json' => $origin,
                'destination_snapshot_json' => $destination,
                'shipping_cost_amount' => $sellerOrder->shipping_amount,
                'buyer_shipping_amount' => $sellerOrder->shipping_amount,
                'provider_cost_amount' => $shipmentData['provider_cost'] ?? 0,
                'weight_gram' => $totalWeight,
            ]);

            ShipmentTrackingEvent::create([
                'shipment_id' => $shipment->id,
                'event_code' => 'CREATED',
                'event_description' => "Pengiriman dibuat dengan nomor resi {$shipment->tracking_number}. Menunggu penjemputan oleh kurir.",
                'location' => $originCity,
                'event_at' => now(),
                'source' => 'system',
            ]);

            $sellerOrder->update(['seller_status' => 'ready_to_ship']);

            return $shipment;
        });
    }

    public function addTrackingEvent(
        string $trackingNumber,
        string $eventCode,
        string $description,
        ?string $location = null,
        ?float $courierLat = null,
        ?float $courierLng = null
    ): Shipment {
        return DB::transaction(function () use ($trackingNumber, $eventCode, $description, $location, $courierLat, $courierLng) {
            $shipment = Shipment::with(['sellerOrder.order'])->where('tracking_number', $trackingNumber)->firstOrFail();

            ShipmentTrackingEvent::create([
                'shipment_id' => $shipment->id,
                'event_code' => $eventCode,
                'event_description' => $description,
                'location' => $location,
                'event_at' => now(),
                'source' => 'courier',
            ]);

            $statusMapping = [
                'PICKED_UP' => 'picked_up',
                'IN_TRANSIT' => 'in_transit',
                'OUT_FOR_DELIVERY' => 'out_for_delivery',
                'DELIVERED' => 'delivered',
                'FAILED' => 'failed',
                'RETURNED' => 'returned',
            ];

            $updateData = [];
            if ($courierLat !== null && $courierLng !== null) {
                $updateData['courier_lat'] = $courierLat;
                $updateData['courier_lng'] = $courierLng;
                $updateData['courier_location_updated_at'] = now();
            }

            if (isset($statusMapping[$eventCode])) {
                $newShipmentStatus = $statusMapping[$eventCode];
                $updateData['status'] = $newShipmentStatus;

                if ($newShipmentStatus === 'picked_up') {
                    $updateData['shipped_at'] = now();
                    if ($shipment->sellerOrder) {
                        $shipment->sellerOrder->update(['seller_status' => 'shipped', 'shipped_at' => now()]);
                    }
                } elseif ($newShipmentStatus === 'delivered') {
                    $updateData['delivered_at'] = now();
                    if ($shipment->sellerOrder) {
                        $shipment->sellerOrder->update(['seller_status' => 'delivered', 'completed_at' => now()]);

                        $parentOrder = $shipment->sellerOrder->order;
                        if ($parentOrder) {
                            $pendingSellerOrders = $parentOrder->sellerOrders()
                                ->whereNotIn('seller_status', ['delivered', 'completed', 'cancelled', 'refunded'])
                                ->count();
                            if ($pendingSellerOrders === 0) {
                                $parentOrder->update(['order_status' => 'completed']);
                            }

                            $codPayment = $parentOrder->payment;
                            if ($codPayment && $codPayment->provider === 'cod' && $codPayment->status !== 'paid') {
                                $codPayment->update([
                                    'status' => 'paid',
                                    'paid_at' => now(),
                                ]);
                                FinancialLedgerEntry::firstOrCreate(
                                    ['idempotency_key' => "LEDGER-COD-{$parentOrder->order_number}"],
                                    [
                                        'order_id' => $parentOrder->id,
                                        'account_owner_type' => 'platform',
                                        'account_owner_id' => 1,
                                        'entry_type' => 'payment_received',
                                        'direction' => 'credit',
                                        'amount' => $codPayment->amount,
                                        'currency' => 'IDR',
                                        'created_at' => now(),
                                    ]
                                );
                            }
                        }
                    }
                }
            }

            if (! empty($updateData)) {
                $shipment->update($updateData);
            }

            return $shipment->fresh(['events', 'provider', 'service', 'courier', 'sellerOrder']);
        });
    }
}
