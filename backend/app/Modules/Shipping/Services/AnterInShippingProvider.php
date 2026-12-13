<?php

namespace App\Modules\Shipping\Services;

use App\Modules\Order\Models\SellerOrder;
use App\Modules\Shipping\Contracts\ShippingProviderInterface;
use App\Modules\Shipping\Models\AnterinTariffRule;
use App\Modules\Shipping\Models\ShippingService;
use Illuminate\Support\Str;

class AnterInShippingProvider implements ShippingProviderInterface
{
    /**
     * Reference city centroids across Indonesia for distance calculation when exact lat/lng is omitted.
     *
     * @var array<string, array{0: float, 1: float}>
     */
    public const CITY_COORDINATES = [
        'jakarta' => [-6.2088, 106.8456],
        'jakarta selatan' => [-6.2615, 106.8106],
        'jakarta pusat' => [-6.1862, 106.8341],
        'jakarta barat' => [-6.1674, 106.7637],
        'jakarta timur' => [-6.2250, 106.9004],
        'jakarta utara' => [-6.1214, 106.9120],
        'bogor' => [-6.5971, 106.8060],
        'depok' => [-6.4025, 106.7942],
        'tangerang' => [-6.1702, 106.6403],
        'tangerang selatan' => [-6.2886, 106.7179],
        'bekasi' => [-6.2383, 106.9756],
        'bandung' => [-6.9175, 107.6191],
        'cimahi' => [-6.8722, 107.5425],
        'cirebon' => [-6.7320, 108.5523],
        'tasikmalaya' => [-7.3274, 108.2207],
        'semarang' => [-6.9667, 110.4167],
        'yogyakarta' => [-7.7956, 110.3695],
        'jogja' => [-7.7956, 110.3695],
        'sleman' => [-7.7161, 110.3556],
        'solo' => [-7.5755, 110.8243],
        'surakarta' => [-7.5755, 110.8243],
        'purwokerto' => [-7.4243, 109.2396],
        'tegal' => [-6.8694, 109.1402],
        'surabaya' => [-7.2575, 112.7521],
        'sidoarjo' => [-7.4478, 112.7183],
        'malang' => [-7.9666, 112.6326],
        'kediri' => [-7.8480, 112.0178],
        'denpasar' => [-8.6705, 115.2126],
        'bali' => [-8.4095, 115.1889],
        'badung' => [-8.5819, 115.1771],
        'mataram' => [-8.5833, 116.1167],
        'bandar lampung' => [-5.4292, 105.2610],
        'lampung' => [-5.4292, 105.2610],
        'palembang' => [-2.9761, 104.7754],
        'jambi' => [-1.6101, 103.6131],
        'pekanbaru' => [0.5071, 101.4478],
        'padang' => [-0.9471, 100.4172],
        'medan' => [3.5952, 98.6722],
        'banda aceh' => [5.5483, 95.3238],
        'batam' => [1.0456, 104.0305],
        'pontianak' => [-0.0263, 109.3425],
        'banjarmasin' => [-3.3186, 114.5944],
        'balikpapan' => [-1.2379, 116.8529],
        'samarinda' => [-0.5022, 117.1536],
        'makassar' => [-5.1477, 119.4327],
        'manado' => [1.4748, 124.8421],
        'jayapura' => [-2.5916, 140.6690],
    ];

    public const DEFAULT_TARIFFS = [
        'reg' => [
            'service_name' => 'AnterIn Regular',
            'base_fee' => 8000,
            'per_km_rate' => 450,
            'per_kg_rate' => 2500,
            'min_fee' => 8000,
            'estimated_min_days' => 1,
            'estimated_max_days' => 2,
        ],
        'sameday' => [
            'service_name' => 'AnterIn Same Day',
            'base_fee' => 15000,
            'per_km_rate' => 900,
            'per_kg_rate' => 4000,
            'min_fee' => 15000,
            'estimated_min_days' => 0,
            'estimated_max_days' => 1,
        ],
        'instant' => [
            'service_name' => 'AnterIn Instant',
            'base_fee' => 22000,
            'per_km_rate' => 1800,
            'per_kg_rate' => 5000,
            'min_fee' => 22000,
            'estimated_min_days' => 0,
            'estimated_max_days' => 0,
        ],
        'cargo' => [
            'service_name' => 'AnterIn Cargo',
            'base_fee' => 18000,
            'per_km_rate' => 300,
            'per_kg_rate' => 1500,
            'min_fee' => 18000,
            'estimated_min_days' => 2,
            'estimated_max_days' => 4,
        ],
    ];

    public function calculateRate(string $originCity, string $destinationCity, int $weightGram, ShippingService $service): array
    {
        return $this->calculateRateWithCoords($originCity, $destinationCity, $weightGram, $service);
    }

    public function calculateRateWithCoords(
        string $originCity,
        string $destinationCity,
        int $weightGram,
        ShippingService $service,
        ?float $originLat = null,
        ?float $originLng = null,
        ?float $destinationLat = null,
        ?float $destinationLng = null
    ): array {
        $distanceKm = $this->computeDistanceKm(
            $originCity,
            $destinationCity,
            $originLat,
            $originLng,
            $destinationLat,
            $destinationLng
        );

        $rule = $this->resolveTariffRule($service);
        $kg = max(1, (int) ceil(max(100, $weightGram) / 1000));

        $distanceCharge = $distanceKm * $rule['per_km_rate'];
        $weightCharge = ($kg - 1) * $rule['per_kg_rate'];
        $rawTotal = $rule['base_fee'] + $distanceCharge + $weightCharge;

        // Round nicely to nearest Rp 500 and clamp to min_fee
        $rounded = (int) (round($rawTotal / 500) * 500);
        $totalCost = max($rule['min_fee'], $rounded);

        $etaText = $this->formatEstimatedDuration($service->service_code, $distanceKm, $rule, $service->provider?->code ?? 'anterin');

        return [
            'shipping_service_id' => $service->id,
            'provider_code' => $service->provider?->code ?? 'anterin',
            'provider_name' => $service->provider?->name ?? 'AnterIn Express',
            'service_code' => $service->service_code,
            'service_name' => $service->service_name ?: $rule['service_name'],
            'cost_amount' => $totalCost,
            'rate' => $totalCost,
            'estimated_days' => $etaText,
            'distance_km' => $distanceKm,
            'weight_gram' => max(100, $weightGram),
            'origin_city' => $originCity,
            'destination_city' => $destinationCity,
        ];
    }

    public function computeDistanceKm(
        string $originCity,
        string $destinationCity,
        ?float $originLat = null,
        ?float $originLng = null,
        ?float $destinationLat = null,
        ?float $destinationLng = null
    ): int {
        [$oLat, $oLng] = ($originLat !== null && $originLng !== null)
            ? [$originLat, $originLng]
            : $this->resolveCityCoords($originCity);

        [$dLat, $dLng] = ($destinationLat !== null && $destinationLng !== null)
            ? [$destinationLat, $destinationLng]
            : $this->resolveCityCoords($destinationCity);

        $earthKm = 6371;
        $dLatRad = deg2rad($dLat - $oLat);
        $dLngRad = deg2rad($dLng - $oLng);
        $a = sin($dLatRad / 2) ** 2
            + cos(deg2rad($oLat)) * cos(deg2rad($dLat)) * sin($dLngRad / 2) ** 2;
        $km = (int) round(2 * $earthKm * atan2(sqrt($a), sqrt(1 - $a)));

        // Minimum intra-city routing distance 4 km so local courier hops reflect real street distance
        if ($km < 4) {
            return strcasecmp(trim($originCity), trim($destinationCity)) === 0 ? 4 : 8;
        }

        return $km;
    }

    /**
     * @return array{0: float, 1: float}
     */
    public function resolveCityCoords(string $city): array
    {
        $clean = strtolower(trim($city));
        if (isset(self::CITY_COORDINATES[$clean])) {
            return self::CITY_COORDINATES[$clean];
        }

        // Longest partial match first so "tangerang selatan" beats "tangerang"
        $keys = array_keys(self::CITY_COORDINATES);
        usort($keys, fn (string $a, string $b) => strlen($b) <=> strlen($a));

        foreach ($keys as $key) {
            if (str_contains($clean, $key)) {
                return self::CITY_COORDINATES[$key];
            }
        }

        return self::CITY_COORDINATES['jakarta selatan'];
    }

    /**
     * @return array{service_name: string, base_fee: int, per_km_rate: int, per_kg_rate: int, min_fee: int, estimated_min_days: int, estimated_max_days: int}
     */
    public function resolveTariffRule(ShippingService $service): array
    {
        $dbRule = AnterinTariffRule::where('service_code', $service->service_code)
            ->where('is_active', true)
            ->first();

        if ($dbRule) {
            return [
                'service_name' => $dbRule->service_name,
                'base_fee' => (int) $dbRule->base_fee,
                'per_km_rate' => (int) $dbRule->per_km_rate,
                'per_kg_rate' => (int) $dbRule->per_kg_rate,
                'min_fee' => (int) $dbRule->min_fee,
                'estimated_min_days' => (int) $dbRule->estimated_min_days,
                'estimated_max_days' => (int) $dbRule->estimated_max_days,
            ];
        }

        $fallback = self::DEFAULT_TARIFFS[$service->service_code] ?? self::DEFAULT_TARIFFS['reg'];

        return [
            'service_name' => $service->service_name ?: $fallback['service_name'],
            'base_fee' => (int) $fallback['base_fee'],
            'per_km_rate' => (int) $fallback['per_km_rate'],
            'per_kg_rate' => (int) $fallback['per_kg_rate'],
            'min_fee' => (int) $fallback['min_fee'],
            'estimated_min_days' => (int) ($service->estimated_min_days ?? $fallback['estimated_min_days']),
            'estimated_max_days' => (int) ($service->estimated_max_days ?? $fallback['estimated_max_days']),
        ];
    }

    public function createShipment(SellerOrder $sellerOrder, ShippingService $service): array
    {
        $trackingNumber = 'ANT-'.date('Ymd').'-'.strtoupper(Str::random(8));

        return [
            'tracking_number' => $trackingNumber,
            'provider_cost' => $sellerOrder->shipping_amount,
        ];
    }

    private function formatEstimatedDuration(string $serviceCode, int $distanceKm, array $rule, string $providerCode = 'anterin'): string
    {
        if ($providerCode !== 'anterin') {
            if ($distanceKm <= 100) {
                return '2-3 hari';
            }
            if ($distanceKm <= 500) {
                return '3-5 hari';
            }

            return '5-7 hari';
        }

        if ($serviceCode === 'instant') {
            if ($distanceKm <= 25) {
                return '2-4 jam (Hari ini)';
            }
            if ($distanceKm <= 45) {
                return '4-8 jam (Hari ini)';
            }

            return '1 hari (Besok tiba)';
        }

        if ($serviceCode === 'sameday') {
            if ($distanceKm <= 35) {
                return '6-10 jam (Hari ini)';
            }
            if ($distanceKm <= 120) {
                return '1 hari (Besok tiba)';
            }

            return '1-2 hari';
        }

        if ($serviceCode === 'cargo') {
            if ($distanceKm <= 100) {
                return '2-3 hari';
            }
            if ($distanceKm <= 500) {
                return '3-5 hari';
            }

            return '5-8 hari';
        }

        // Regular (reg) realistic inter-city estimation like JNE/J&T
        if ($distanceKm <= 30) {
            return '1-2 hari';
        }
        if ($distanceKm <= 150) {
            return '2-3 hari';
        }
        if ($distanceKm <= 500) {
            return '3-4 hari';
        }

        return '4-6 hari';
    }
}
