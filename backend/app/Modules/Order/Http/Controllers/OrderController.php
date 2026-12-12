<?php

namespace App\Modules\Order\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Auth\Models\UserNotification;
use App\Modules\Inventory\Models\InventoryReservation;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Order\Http\Resources\OrderResource;
use App\Modules\Order\Http\Resources\SellerOrderResource;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\SellerOrder;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrderController extends Controller
{
    use ApiResponse;

    /**
     * List buyer orders
     */
    public function index(Request $request): JsonResponse
    {
        $orders = Order::with([
            'sellerOrders.items.product',
            'sellerOrders.items.review',
            'sellerOrders.store',
            'sellerOrders.returnRequest',
            'sellerOrders.shipment.provider',
            'sellerOrders.shipment.service',
            'sellerOrders.shipment.events',
            'payment',
        ])
            ->where('buyer_id', $request->user()->id)
            ->latest()
            ->paginate($request->input('per_page', 15));

        return $this->successResponse(
            OrderResource::collection($orders),
            'Orders retrieved successfully',
            200,
            [
                'current_page' => $orders->currentPage(),
                'total' => $orders->total(),
                'per_page' => $orders->perPage(),
                'last_page' => $orders->lastPage(),
            ]
        );
    }

    /**
     * Get buyer order detail
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $order = Order::with([
            'sellerOrders.items.product',
            'sellerOrders.items.review',
            'sellerOrders.store',
            'sellerOrders.returnRequest',
            'sellerOrders.shipment.provider',
            'sellerOrders.shipment.service',
            'sellerOrders.shipment.events',
            'payment',
        ])
            ->where('buyer_id', $request->user()->id)
            ->findOrFail($id);

        return $this->successResponse(new OrderResource($order), 'Order detail retrieved successfully');
    }

    /**
     * Cancel unpaid buyer order and release reserved stock
     */
    public function cancel(Request $request, int $id, InventoryService $inventoryService): JsonResponse
    {
        $order = Order::with(['sellerOrders', 'payment'])
            ->where('buyer_id', $request->user()->id)
            ->findOrFail($id);

        if ($order->order_status !== 'pending_payment') {
            return $this->errorResponse(
                'Pesanan hanya dapat dibatalkan saat masih menunggu pembayaran.',
                422,
                null,
                'CANNOT_CANCEL_ORDER'
            );
        }

        DB::transaction(function () use ($order, $inventoryService) {
            $order->update([
                'order_status' => 'cancelled',
                'cancelled_at' => now(),
            ]);

            $order->sellerOrders()->update([
                'seller_status' => 'cancelled',
                'cancelled_at' => now(),
            ]);

            if ($order->payment && $order->payment->status === 'pending') {
                $order->payment->update(['status' => 'failed']);
            }

            $reservations = InventoryReservation::where('checkout_reference', $order->order_number)
                ->where('status', 'active')
                ->get();

            foreach ($reservations as $reservation) {
                $inventoryService->releaseReservation($reservation);
            }
        });

        UserNotification::notify(
            $request->user()->id,
            'Pesanan Dibatalkan',
            "Pesanan {$order->order_number} telah dibatalkan dan reservasi stok dilepaskan.",
            "/orders/{$order->id}",
            'warning'
        );

        return $this->successResponse(
            new OrderResource($order->fresh([
                'sellerOrders.items.product',
                'sellerOrders.items.review',
                'sellerOrders.store',
                'sellerOrders.returnRequest',
                'payment',
            ])),
            'Pesanan berhasil dibatalkan'
        );
    }

    /**
     * List seller orders for authenticated seller's store
     */
    public function sellerOrders(Request $request): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller || ! $seller->store) {
            return $this->errorResponse('Toko tidak ditemukan untuk akun ini', 404);
        }

        $sellerOrders = SellerOrder::with([
            'order',
            'store',
            'items',
            'shipment.provider',
            'shipment.service',
            'shipment.events',
        ])
            ->where('store_id', $seller->store->id)
            ->latest()
            ->paginate($request->input('per_page', 20));

        return $this->successResponse(
            SellerOrderResource::collection($sellerOrders),
            'Seller orders retrieved successfully',
            200,
            [
                'current_page' => $sellerOrders->currentPage(),
                'total' => $sellerOrders->total(),
                'per_page' => $sellerOrders->perPage(),
                'last_page' => $sellerOrders->lastPage(),
            ]
        );
    }

    /**
     * Update seller order status
     */
    public function updateSellerOrderStatus(Request $request, int $id): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller || ! $seller->store) {
            return $this->errorResponse('Toko tidak ditemukan untuk akun ini', 404);
        }

        $sellerOrder = SellerOrder::with(['order', 'items', 'shipment'])
            ->where('store_id', $seller->store->id)
            ->findOrFail($id);

        $request->validate([
            'status' => ['required', 'string', 'in:accepted,processing,ready_to_ship,completed,cancelled'],
        ]);

        $nextStatus = $request->input('status');

        if ($nextStatus === 'cancelled') {
            if (in_array($sellerOrder->seller_status, ['shipped', 'delivered', 'completed', 'cancelled', 'refunded'], true) || $sellerOrder->shipment) {
                return $this->errorResponse('Pesanan yang sudah dikirim atau selesai tidak dapat dibatalkan oleh toko.', 422);
            }

            $sellerOrder->update([
                'seller_status' => 'cancelled',
                'cancelled_at' => now(),
            ]);

            if ($sellerOrder->order?->buyer_id) {
                UserNotification::notify(
                    $sellerOrder->order->buyer_id,
                    'Pesanan Dibatalkan Toko',
                    "Pesanan {$sellerOrder->seller_order_number} dibatalkan oleh penjual.",
                    "/orders/{$sellerOrder->order_id}",
                    'warning'
                );
            }

            return $this->successResponse(new SellerOrderResource($sellerOrder->fresh()), 'Pesanan berhasil dibatalkan');
        }

        $sellerOrder->update([
            'seller_status' => $nextStatus,
            'accepted_at' => $nextStatus === 'accepted' ? now() : $sellerOrder->accepted_at,
            'completed_at' => $nextStatus === 'completed' ? now() : $sellerOrder->completed_at,
        ]);

        return $this->successResponse(new SellerOrderResource($sellerOrder->fresh()), 'Status pesanan berhasil diperbarui');
    }
}
