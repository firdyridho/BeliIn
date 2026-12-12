<?php

namespace App\Modules\Shipping\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Auth\Models\UserNotification;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Shipping\Http\Resources\ShipmentResource;
use App\Modules\Shipping\Models\AnterinTariffProposal;
use App\Modules\Shipping\Models\AnterinTariffRule;
use App\Modules\Shipping\Models\Shipment;
use App\Modules\Shipping\Models\ShipmentTrackingEvent;
use App\Modules\Shipping\Models\ShippingService;
use App\Modules\Shipping\Services\AnterInShippingProvider;
use App\Modules\Shipping\Services\ShippingManager;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class LogisticsController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected ShippingManager $shippingManager
    ) {}

    public function overview(Request $request): JsonResponse
    {
        $user = $request->user()->loadMissing('roles');
        $isOperatorOrAdmin = $user->hasRole('anterin_operator') || $user->hasRole('admin');

        $baseQuery = Shipment::query();
        if (! $isOperatorOrAdmin) {
            $baseQuery->where('courier_id', $user->id);
        }

        $pendingPickup = (clone $baseQuery)->where('status', 'pending_pickup')->count();
        $inTransit = (clone $baseQuery)->whereIn('status', ['picked_up', 'in_transit'])->count();
        $outForDelivery = (clone $baseQuery)->where('status', 'out_for_delivery')->count();
        $delivered = (clone $baseQuery)->where('status', 'delivered')->count();
        $unassigned = Shipment::whereNull('courier_id')->count();
        $walkInCount = (clone $baseQuery)->where('shipment_type', 'walk_in')->count();

        $services = ShippingService::with('provider')
            ->where('is_active', true)
            ->whereHas('provider', fn ($q) => $q->where('code', 'anterin'))
            ->get()
            ->map(fn (ShippingService $s) => [
                'id' => $s->id,
                'service_code' => $s->service_code,
                'service_name' => $s->service_name,
                'estimated_min_days' => (int) $s->estimated_min_days,
                'estimated_max_days' => (int) $s->estimated_max_days,
            ]);

        $couriers = $isOperatorOrAdmin
            ? User::whereHas('roles', fn ($q) => $q->where('slug', 'courier'))
                ->withCount(['shipments as active_shipments_count' => fn ($q) => $q->whereNotIn('status', ['delivered', 'returned'])])
                ->get(['id', 'name', 'email', 'phone', 'status'])
                ->map(fn (User $c) => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'email' => $c->email,
                    'phone' => $c->phone,
                    'status' => $c->status,
                    'active_shipments_count' => (int) ($c->active_shipments_count ?? 0),
                ])
            : [];

        return $this->successResponse([
            'summary' => [
                'pending_pickup' => $pendingPickup,
                'in_transit' => $inTransit,
                'out_for_delivery' => $outForDelivery,
                'delivered' => $delivered,
                'unassigned' => $isOperatorOrAdmin ? $unassigned : 0,
                'walk_in_count' => $walkInCount,
                'total_shipments' => (clone $baseQuery)->count(),
            ],
            'couriers' => $couriers,
            'services' => $services,
            'is_operator' => $isOperatorOrAdmin,
        ], 'Logistics overview retrieved');
    }

    public function shipments(Request $request): JsonResponse
    {
        $user = $request->user()->loadMissing('roles');
        $isOperatorOrAdmin = $user->hasRole('anterin_operator') || $user->hasRole('admin');

        $query = Shipment::with(['provider', 'service', 'events', 'courier', 'sellerOrder.store'])
            ->latest();

        if (! $isOperatorOrAdmin) {
            $query->where('courier_id', $user->id);
        } elseif ($courierId = $request->input('courier_id')) {
            if ($courierId === 'unassigned') {
                $query->whereNull('courier_id');
            } else {
                $query->where('courier_id', (int) $courierId);
            }
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($shipmentType = $request->input('shipment_type')) {
            $query->where('shipment_type', $shipmentType);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('tracking_number', 'like', "%{$search}%")
                    ->orWhere('origin_snapshot_json', 'like', "%{$search}%")
                    ->orWhere('destination_snapshot_json', 'like', "%{$search}%")
                    ->orWhereHas('sellerOrder', fn ($sq) => $sq->where('seller_order_number', 'like', "%{$search}%"));
            });
        }

        $shipments = $query->paginate(20);

        return $this->successResponse(
            ShipmentResource::collection($shipments),
            'Logistics shipments retrieved',
            200,
            [
                'current_page' => $shipments->currentPage(),
                'total' => $shipments->total(),
                'per_page' => $shipments->perPage(),
                'last_page' => $shipments->lastPage(),
            ]
        );
    }

    public function assignCourier(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'courier_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        $courier = User::with('roles')->findOrFail($validated['courier_id']);
        if (! $courier->hasRole('courier')) {
            return $this->errorResponse('Pengguna yang dipilih tidak memiliki role courier.', 422);
        }

        $shipment = Shipment::findOrFail($id);
        $shipment->update([
            'courier_id' => $courier->id,
            'assigned_at' => now(),
        ]);

        ShipmentTrackingEvent::create([
            'shipment_id' => $shipment->id,
            'event_code' => 'COURIER_ASSIGNED',
            'event_description' => "Kurir {$courier->name} telah ditugaskan untuk menjemput & mengantar paket.",
            'location' => $shipment->origin_snapshot_json['city'] ?? 'Hub AnterIn',
            'event_at' => now(),
            'source' => 'operator',
        ]);

        return $this->successResponse(
            new ShipmentResource($shipment->fresh(['provider', 'service', 'events', 'courier', 'sellerOrder.store'])),
            'Kurir berhasil ditugaskan'
        );
    }

    public function updateShipmentStatus(Request $request, int $id): JsonResponse
    {
        $user = $request->user()->loadMissing('roles');
        $isOperatorOrAdmin = $user->hasRole('anterin_operator') || $user->hasRole('admin');

        $shipment = Shipment::findOrFail($id);

        if (! $isOperatorOrAdmin && $shipment->courier_id !== $user->id) {
            return $this->errorResponse('Anda tidak ditugaskan untuk pengiriman ini.', 403);
        }

        $validated = $request->validate([
            'event_code' => ['required', 'string', 'in:PICKED_UP,IN_TRANSIT,OUT_FOR_DELIVERY,DELIVERED,FAILED,RETURNED'],
            'location' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:255'],
            'delivery_proof_note' => ['nullable', 'string', 'max:255'],
            'delivery_proof_image' => ['nullable', 'string', 'max:500'],
            'courier_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'courier_lng' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $updated = $this->shippingManager->addTrackingEvent(
            trackingNumber: $shipment->tracking_number,
            eventCode: $validated['event_code'],
            description: $validated['description'],
            location: $validated['location'],
            courierLat: isset($validated['courier_lat']) ? (float) $validated['courier_lat'] : null,
            courierLng: isset($validated['courier_lng']) ? (float) $validated['courier_lng'] : null
        );

        if (! empty($validated['delivery_proof_note']) || ! empty($validated['delivery_proof_image'])) {
            $updated->update([
                'delivery_proof_note' => $validated['delivery_proof_note'] ?? $updated->delivery_proof_note,
                'delivery_proof_image' => $validated['delivery_proof_image'] ?? $updated->delivery_proof_image,
            ]);
        }

        return $this->successResponse(
            new ShipmentResource($updated->fresh(['provider', 'service', 'events', 'courier', 'sellerOrder.store'])),
            'Status pengiriman berhasil diperbarui'
        );
    }

    public function uploadProof(Request $request): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ]);

        $path = Storage::disk('public')->putFile('delivery-proofs', $request->file('image'));

        return $this->successResponse([
            'path' => $path,
            'url' => '/api/v1/media/'.$path,
        ], 'Bukti pengantaran berhasil diunggah', 201);
    }

    public function updateCourierLocation(Request $request, int $id): JsonResponse
    {
        $user = $request->user()->loadMissing('roles');
        $isOperatorOrAdmin = $user->hasRole('anterin_operator') || $user->hasRole('admin');
        $shipment = Shipment::findOrFail($id);

        if (! $isOperatorOrAdmin && $shipment->courier_id !== $user->id) {
            return $this->errorResponse('Anda tidak ditugaskan untuk pengiriman ini.', 403);
        }

        $validated = $request->validate([
            'courier_lat' => ['required', 'numeric', 'between:-90,90'],
            'courier_lng' => ['required', 'numeric', 'between:-180,180'],
        ]);

        $shipment->update([
            'courier_lat' => (float) $validated['courier_lat'],
            'courier_lng' => (float) $validated['courier_lng'],
            'courier_location_updated_at' => now(),
        ]);

        return $this->successResponse(
            new ShipmentResource($shipment->fresh(['provider', 'service', 'events', 'courier', 'sellerOrder.store'])),
            'Koordinat GPS kurir diperbarui'
        );
    }

    public function createWalkInShipment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'shipping_service_id' => ['required', 'integer', 'exists:shipping_services,id'],
            'sender_name' => ['required', 'string', 'max:120'],
            'sender_phone' => ['required', 'string', 'max:30'],
            'sender_city' => ['required', 'string', 'max:120'],
            'sender_address' => ['required', 'string', 'max:500'],
            'sender_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'sender_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'recipient_name' => ['required', 'string', 'max:120'],
            'recipient_phone' => ['required', 'string', 'max:30'],
            'recipient_city' => ['required', 'string', 'max:120'],
            'recipient_address' => ['required', 'string', 'max:500'],
            'recipient_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'recipient_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'weight_gram' => ['required', 'integer', 'min:100', 'max:100000'],
            'package_notes' => ['nullable', 'string', 'max:500'],
            'is_paid' => ['sometimes', 'boolean'],
            'courier_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $courier = null;
        if (! empty($validated['courier_id'])) {
            $courier = User::with('roles')->findOrFail($validated['courier_id']);
            if (! $courier->hasRole('courier')) {
                return $this->errorResponse('Pengguna yang dipilih bukan kurir AnterIn.', 422);
            }
        }

        $service = ShippingService::with('provider')->findOrFail($validated['shipping_service_id']);
        $provider = $this->shippingManager->getProvider($service->provider->code);

        $rateInfo = $provider instanceof AnterInShippingProvider
            ? $provider->calculateRateWithCoords(
                $validated['sender_city'],
                $validated['recipient_city'],
                (int) $validated['weight_gram'],
                $service,
                isset($validated['sender_lat']) ? (float) $validated['sender_lat'] : null,
                isset($validated['sender_lng']) ? (float) $validated['sender_lng'] : null,
                isset($validated['recipient_lat']) ? (float) $validated['recipient_lat'] : null,
                isset($validated['recipient_lng']) ? (float) $validated['recipient_lng'] : null
            )
            : $provider->calculateRate($validated['sender_city'], $validated['recipient_city'], (int) $validated['weight_gram'], $service);

        $shippingCost = (int) ($rateInfo['cost_amount'] ?? $rateInfo['rate'] ?? 10000);
        $isPaid = (bool) ($validated['is_paid'] ?? true);

        $shipment = DB::transaction(function () use ($request, $validated, $service, $courier, $shippingCost, $isPaid, $rateInfo) {
            $trackingNumber = 'ANT-WALK-'.strtoupper(Str::random(8));

            $originSnapshot = [
                'store_name' => 'Loket AnterIn ('.$validated['sender_name'].')',
                'sender_name' => $validated['sender_name'],
                'sender_phone' => $validated['sender_phone'],
                'city' => $validated['sender_city'],
                'address_line' => $validated['sender_address'],
                'latitude' => isset($validated['sender_lat']) ? (float) $validated['sender_lat'] : null,
                'longitude' => isset($validated['sender_lng']) ? (float) $validated['sender_lng'] : null,
            ];

            $destinationSnapshot = [
                'recipient_name' => $validated['recipient_name'],
                'phone' => $validated['recipient_phone'],
                'city' => $validated['recipient_city'],
                'address_line' => $validated['recipient_address'],
                'latitude' => isset($validated['recipient_lat']) ? (float) $validated['recipient_lat'] : null,
                'longitude' => isset($validated['recipient_lng']) ? (float) $validated['recipient_lng'] : null,
            ];

            $shipment = Shipment::create([
                'shipment_type' => 'walk_in',
                'seller_order_id' => null,
                'created_by' => $request->user()->id,
                'courier_id' => $courier?->id,
                'assigned_at' => $courier ? now() : null,
                'shipping_provider_id' => $service->shipping_provider_id,
                'shipping_service_id' => $service->id,
                'tracking_number' => $trackingNumber,
                'status' => 'pending_pickup',
                'origin_snapshot_json' => $originSnapshot,
                'destination_snapshot_json' => $destinationSnapshot,
                'shipping_cost_amount' => $shippingCost,
                'buyer_shipping_amount' => $shippingCost,
                'provider_cost_amount' => (int) round($shippingCost * 0.7),
                'walk_in_payment_status' => $isPaid ? 'paid' : 'unpaid',
                'weight_gram' => (int) $validated['weight_gram'],
                'package_notes' => $validated['package_notes'] ?? null,
            ]);

            ShipmentTrackingEvent::create([
                'shipment_id' => $shipment->id,
                'event_code' => 'CREATED',
                'event_description' => sprintf(
                    'Paket walk-in diterima di loket AnterIn (%s -> %s, %.1f km, %s gram). Resi: %s.',
                    $validated['sender_city'],
                    $validated['recipient_city'],
                    (float) ($rateInfo['distance_km'] ?? 0),
                    number_format((int) $validated['weight_gram']),
                    $trackingNumber
                ),
                'location' => $validated['sender_city'],
                'event_at' => now(),
                'source' => 'operator',
            ]);

            if ($courier) {
                ShipmentTrackingEvent::create([
                    'shipment_id' => $shipment->id,
                    'event_code' => 'COURIER_ASSIGNED',
                    'event_description' => "Kurir {$courier->name} ditugaskan langsung oleh operator loket.",
                    'location' => $validated['sender_city'],
                    'event_at' => now(),
                    'source' => 'operator',
                ]);
            }

            if ($isPaid) {
                FinancialLedgerEntry::create([
                    'account_owner_type' => 'platform',
                    'account_owner_id' => 1,
                    'entry_type' => 'walk_in_shipping',
                    'direction' => 'credit',
                    'amount' => $shippingCost,
                    'currency' => 'IDR',
                    'idempotency_key' => "WALKIN-{$trackingNumber}",
                    'created_at' => now(),
                ]);
            }

            return $shipment;
        });

        return $this->successResponse(
            new ShipmentResource($shipment->load(['provider', 'service', 'events', 'courier'])),
            'Pengiriman walk-in berhasil dibuat',
            201
        );
    }

    public function tariffs(): JsonResponse
    {
        $dbRules = AnterinTariffRule::all()->keyBy('service_code');
        $rules = collect(AnterInShippingProvider::DEFAULT_TARIFFS)->map(function ($default, $code) use ($dbRules) {
            $rule = $dbRules->get($code);

            return [
                'service_code' => $code,
                'service_name' => $rule?->service_name ?? $default['service_name'],
                'base_fee' => (int) ($rule?->base_fee ?? $default['base_fee']),
                'per_km_rate' => (int) ($rule?->per_km_rate ?? $default['per_km_rate']),
                'per_kg_rate' => (int) ($rule?->per_kg_rate ?? $default['per_kg_rate']),
                'min_fee' => (int) ($rule?->min_fee ?? $default['min_fee']),
                'estimated_min_days' => (int) ($rule?->estimated_min_days ?? $default['estimated_min_days']),
                'estimated_max_days' => (int) ($rule?->estimated_max_days ?? $default['estimated_max_days']),
                'updated_at' => $rule?->updated_at?->toISOString(),
            ];
        })->values();

        $proposals = AnterinTariffProposal::with(['proposer:id,name', 'reviewer:id,name'])
            ->latest()
            ->limit(25)
            ->get()
            ->map(fn (AnterinTariffProposal $p) => $this->serializeProposal($p));

        return $this->successResponse([
            'rules' => $rules,
            'proposals' => $proposals,
        ], 'Daftar tarif dan usulan AnterIn Express');
    }

    public function proposeTariff(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'service_code' => ['required', 'string', 'in:reg,sameday,instant,cargo'],
            'base_fee' => ['required', 'integer', 'min:1000', 'max:500000'],
            'per_km_rate' => ['required', 'integer', 'min:0', 'max:50000'],
            'per_kg_rate' => ['required', 'integer', 'min:0', 'max:100000'],
            'min_fee' => ['required', 'integer', 'min:1000', 'max:500000'],
            'estimated_min_days' => ['nullable', 'integer', 'min:0', 'max:14'],
            'estimated_max_days' => ['nullable', 'integer', 'min:0', 'max:14'],
            'reason' => ['required', 'string', 'max:500'],
        ]);

        $default = AnterInShippingProvider::DEFAULT_TARIFFS[$validated['service_code']];
        $minDays = $validated['estimated_min_days'] ?? $default['estimated_min_days'];
        $maxDays = max($minDays, $validated['estimated_max_days'] ?? $default['estimated_max_days']);

        $proposal = AnterinTariffProposal::create([
            'service_code' => $validated['service_code'],
            'base_fee' => (int) $validated['base_fee'],
            'per_km_rate' => (int) $validated['per_km_rate'],
            'per_kg_rate' => (int) $validated['per_kg_rate'],
            'min_fee' => (int) $validated['min_fee'],
            'estimated_min_days' => $minDays,
            'estimated_max_days' => $maxDays,
            'reason' => trim($validated['reason']),
            'status' => 'pending',
            'proposed_by' => $request->user()->id,
        ]);

        $financeUsers = User::whereHas('roles', fn ($q) => $q->where('slug', 'finance'))->get();
        foreach ($financeUsers as $fin) {
            UserNotification::notify(
                $fin->id,
                'Usulan Perubahan Tarif AnterIn Express',
                "Operator {$request->user()->name} mengusulkan tarif baru untuk layanan ".strtoupper($validated['service_code']).". Menunggu persetujuan Finance.",
                '/finance',
                'finance_policy'
            );
        }

        return $this->successResponse(
            $this->serializeProposal($proposal->fresh(['proposer:id,name', 'reviewer:id,name'])),
            'Usulan tarif berhasil dikirim ke tim Finance untuk persetujuan.',
            201
        );
    }

    private function serializeProposal(AnterinTariffProposal $proposal): array
    {
        return [
            'id' => $proposal->id,
            'service_code' => $proposal->service_code,
            'service_name' => AnterInShippingProvider::DEFAULT_TARIFFS[$proposal->service_code]['service_name'] ?? strtoupper($proposal->service_code),
            'base_fee' => (int) $proposal->base_fee,
            'per_km_rate' => (int) $proposal->per_km_rate,
            'per_kg_rate' => (int) $proposal->per_kg_rate,
            'min_fee' => (int) $proposal->min_fee,
            'estimated_min_days' => $proposal->estimated_min_days !== null ? (int) $proposal->estimated_min_days : null,
            'estimated_max_days' => $proposal->estimated_max_days !== null ? (int) $proposal->estimated_max_days : null,
            'reason' => $proposal->reason,
            'status' => $proposal->status,
            'proposed_by_name' => $proposal->proposer?->name,
            'reviewed_by_name' => $proposal->reviewer?->name,
            'review_note' => $proposal->review_note,
            'reviewed_at' => $proposal->reviewed_at?->toISOString(),
            'created_at' => $proposal->created_at?->toISOString(),
        ];
    }
}
