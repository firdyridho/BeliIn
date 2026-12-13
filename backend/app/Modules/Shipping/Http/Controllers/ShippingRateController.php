<?php

namespace App\Modules\Shipping\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Seller\Models\Store;
use App\Modules\Shipping\Services\ShippingManager;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ShippingRateController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected ShippingManager $shippingManager
    ) {}

    public function calculate(Request $request): JsonResponse
    {
        $originCity = $request->input('origin_city');
        $originLat = $request->filled('origin_lat') ? (float) $request->input('origin_lat') : null;
        $originLng = $request->filled('origin_lng') ? (float) $request->input('origin_lng') : null;

        if ($request->filled('store_id')) {
            $store = Store::find($request->input('store_id'));
            if ($store) {
                $originCity = $originCity ?: $store->city;
                $originLat ??= $store->latitude !== null ? (float) $store->latitude : null;
                $originLng ??= $store->longitude !== null ? (float) $store->longitude : null;
            }
        }
        $originCity = $originCity ?: 'Jakarta Selatan';

        $destinationCity = $request->input('destination_city') ?: 'Jakarta Selatan';
        $destinationLat = $request->filled('destination_lat') ? (float) $request->input('destination_lat') : null;
        $destinationLng = $request->filled('destination_lng') ? (float) $request->input('destination_lng') : null;
        $weightGram = (int) ($request->input('weight_gram') ?: ($request->input('total_weight') ?: 500));

        $rates = $this->shippingManager->calculateAllRates(
            originCity: $originCity,
            destinationCity: $destinationCity,
            weightGram: max(100, $weightGram),
            originLat: $originLat,
            originLng: $originLng,
            destinationLat: $destinationLat,
            destinationLng: $destinationLng
        );

        $normalized = array_map(function ($r) {
            $providerCode = $r['provider_code'] ?? 'anterin';
            $serviceCode = $r['service_code'] ?? 'reg';

            return [
                'shipping_service_id' => $r['shipping_service_id'] ?? null,
                'rate_key' => "{$providerCode}:{$serviceCode}",
                'provider_code' => $providerCode,
                'provider_name' => $r['provider_name'] ?? 'AnterIn Express',
                'service_code' => $serviceCode,
                'service_name' => $r['service_name'] ?? 'AnterIn Regular',
                'rate' => (int) ($r['cost_amount'] ?? $r['rate'] ?? 10000),
                'cost_amount' => (int) ($r['cost_amount'] ?? $r['rate'] ?? 10000),
                'etd' => $r['estimated_days'] ?? '1-2 hari',
                'estimated_days' => $r['estimated_days'] ?? '1-2 hari',
                'distance_km' => (int) ($r['distance_km'] ?? 0),
                'weight_gram' => (int) ($r['weight_gram'] ?? 500),
                'origin_city' => $r['origin_city'] ?? null,
                'destination_city' => $r['destination_city'] ?? null,
            ];
        }, $rates);

        return $this->successResponse($normalized, 'Shipping rates calculated successfully');
    }
}
