<?php

namespace App\Modules\Shipping\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Shipping\Http\Resources\ShipmentResource;
use App\Modules\Shipping\Models\Shipment;
use App\Modules\Shipping\Models\ShipmentTrackingEvent;
use App\Modules\Shipping\Services\ShippingManager;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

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
                'total_shipments' => (clone $baseQuery)->count(),
            ],
            'couriers' => $couriers,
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

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('tracking_number', 'like', "%{$search}%")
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
        ]);

        $updated = $this->shippingManager->addTrackingEvent(
            trackingNumber: $shipment->tracking_number,
            eventCode: $validated['event_code'],
            description: $validated['description'],
            location: $validated['location']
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
}
