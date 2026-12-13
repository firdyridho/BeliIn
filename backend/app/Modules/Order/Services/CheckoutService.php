<?php

namespace App\Modules\Order\Services;

use App\Models\User;
use App\Modules\Auth\Models\UserAddress;
use App\Modules\Auth\Models\UserNotification;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Order\Models\Cart;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\OrderItem;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Order\Models\Voucher;
use App\Modules\Payment\Models\CommissionSnapshot;
use App\Modules\Payment\Services\CommissionService;
use App\Modules\Payment\Services\FinancialPolicyService;
use Exception;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CheckoutService
{
    public function __construct(
        protected InventoryService $inventoryService,
        protected ?FinancialPolicyService $policyService = null,
        protected ?CommissionService $commissionService = null
    ) {
        $this->policyService ??= app(FinancialPolicyService::class);
        $this->commissionService ??= app(CommissionService::class);
    }

    public function checkout(User $buyer, array $data): Order
    {
        return DB::transaction(function () use ($buyer, $data) {
            $address = UserAddress::where('user_id', $buyer->id)->findOrFail($data['address_id']);
            $cart = Cart::with(['items.variant.product.store'])->firstOrCreate(['user_id' => $buyer->id]);

            $cartItems = $cart->items;
            if (! empty($data['cart_item_ids'])) {
                $cartItems = $cartItems->whereIn('id', $data['cart_item_ids']);
            }

            if ($cartItems->isEmpty()) {
                throw new Exception('Cart is empty', 400);
            }

            // Map store shipping configs by store_id
            $shippingByStore = collect($data['store_shipping'])->keyBy('store_id');

            // Generate unique order number
            $orderNumber = 'ORD-'.date('Ymd').'-'.strtoupper(Str::random(6));
            $policy = $this->policyService->getActivePolicy();
            $reservationMinutes = max(5, (int) $policy->reservation_ttl_minutes);

            // Reserve stock for all items
            foreach ($cartItems as $item) {
                $this->inventoryService->reserve(
                    variantId: $item->product_variant_id,
                    quantity: $item->quantity,
                    checkoutRef: $orderNumber,
                    durationMinutes: $reservationMinutes
                );
            }

            // Calculate overall totals
            $overallSubtotal = 0;
            $overallShipping = 0;
            $storeGroups = $cartItems->groupBy(fn ($item) => $item->variant->product->store_id);

            foreach ($storeGroups as $storeId => $items) {
                $storeSubtotal = $items->sum(fn ($i) => $i->variant->effectivePriceAmount() * $i->quantity);
                $overallSubtotal += $storeSubtotal;
                $storeShipping = $shippingByStore->get($storeId)['shipping_amount'] ?? 0;
                $overallShipping += $storeShipping;
            }

            $discountAmount = 0;
            $appliedVoucher = null;
            if (! empty($data['voucher_code'])) {
                $code = strtoupper(trim((string) $data['voucher_code']));
                $appliedVoucher = Voucher::where('code', $code)->lockForUpdate()->first();
                if (! $appliedVoucher) {
                    throw new Exception('Kode voucher tidak ditemukan.', 422);
                }
                if ($err = $appliedVoucher->validateForSubtotal($overallSubtotal)) {
                    throw new Exception($err, 422);
                }
                $discountAmount = $appliedVoucher->computeDiscount($overallSubtotal);
                $appliedVoucher->increment('used_count');
            }

            $serviceFee = $this->policyService->calculateBuyerServiceFee(
                max(0, $overallSubtotal - $discountAmount),
                $policy
            );
            $totalAmount = max(0, $overallSubtotal - $discountAmount) + $overallShipping + $serviceFee;

            // Create Parent Order
            $order = Order::create([
                'order_number' => $orderNumber,
                'buyer_id' => $buyer->id,
                'shipping_address_snapshot_json' => [
                    'recipient_name' => $address->recipient_name,
                    'phone' => $address->phone,
                    'address_line' => $address->address_line,
                    'province' => $address->province,
                    'city' => $address->city,
                    'district' => $address->district,
                    'village' => $address->village,
                    'postal_code' => $address->postal_code,
                    'latitude' => $address->latitude ? (float) $address->latitude : null,
                    'longitude' => $address->longitude ? (float) $address->longitude : null,
                ],
                'subtotal_amount' => $overallSubtotal,
                'discount_amount' => $discountAmount,
                'shipping_amount' => $overallShipping,
                'service_fee_amount' => $serviceFee,
                'total_amount' => $totalAmount,
                'currency' => 'IDR',
                'order_status' => 'pending_payment',
                'placed_at' => now(),
            ]);

            // Create Child Seller Orders and Order Items
            foreach ($storeGroups as $storeId => $items) {
                $storeShippingConfig = $shippingByStore->get($storeId) ?? [];
                $storeSubtotal = $items->sum(fn ($i) => $i->variant->effectivePriceAmount() * $i->quantity);
                $storeShipping = $storeShippingConfig['shipping_amount'] ?? 0;
                $sellerOrderNumber = 'SO-'.date('Ymd').'-'.strtoupper(Str::random(6));

                $sellerOrder = SellerOrder::create([
                    'order_id' => $order->id,
                    'store_id' => $storeId,
                    'seller_order_number' => $sellerOrderNumber,
                    'subtotal_amount' => $storeSubtotal,
                    'discount_amount' => 0,
                    'shipping_amount' => $storeShipping,
                    'shipping_service_code' => $storeShippingConfig['shipping_service_code'] ?? 'reg',
                    'buyer_notes' => $storeShippingConfig['buyer_notes'] ?? null,
                    'commission_amount' => 0,
                    'seller_status' => 'pending',
                ]);

                $storeCommissionTotal = 0;

                foreach ($items as $item) {
                    $variant = $item->variant;
                    $product = $variant->product;
                    $unitPrice = $variant->effectivePriceAmount();
                    $lineTotal = $unitPrice * $item->quantity;
                    $rule = $this->commissionService->resolveRuleForProduct((int) $storeId, $product->category_id ? (int) $product->category_id : null);
                    $itemCommission = $this->commissionService->computeItemCommission($lineTotal, (int) $item->quantity, $rule);
                    $storeCommissionTotal += $itemCommission;

                    $orderItem = OrderItem::create([
                        'seller_order_id' => $sellerOrder->id,
                        'product_id' => $product->id,
                        'product_variant_id' => $variant->id,
                        'product_name_snapshot' => $product->name,
                        'variant_name_snapshot' => $variant->variant_name,
                        'sku_snapshot' => $variant->sku,
                        'unit_price_amount' => $unitPrice,
                        'quantity' => $item->quantity,
                        'discount_amount' => 0,
                        'line_total_amount' => $lineTotal,
                        'commission_rate_snapshot' => $rule['rate_basis_points'],
                        'commission_amount_snapshot' => $itemCommission,
                        'weight_snapshot_gram' => $product->weight_gram,
                    ]);

                    CommissionSnapshot::create([
                        'order_item_id' => $orderItem->id,
                        'seller_order_id' => $sellerOrder->id,
                        'store_id' => $storeId,
                        'commission_rule_id' => $rule['rule_id'],
                        'scope_type' => $rule['scope_type'],
                        'rate_basis_points' => $rule['rate_basis_points'],
                        'fixed_amount' => $rule['fixed_amount'],
                        'commission_amount' => $itemCommission,
                        'snapshot_json' => [
                            'rule_name' => $rule['name'],
                            'commission_mode' => $policy->commission_mode,
                            'line_total_amount' => $lineTotal,
                            'quantity' => (int) $item->quantity,
                        ],
                        'created_at' => now(),
                    ]);
                }

                $sellerOrder->update(['commission_amount' => $storeCommissionTotal]);
            }

            // Remove purchased items from cart
            $cart->items()->whereIn('id', $cartItems->pluck('id'))->delete();

            UserNotification::notify(
                $buyer->id,
                'Pesanan Berhasil Dibuat',
                "Pesanan {$order->order_number} menunggu pembayaran sebesar Rp ".number_format($order->total_amount, 0, ',', '.').'.',
                "/orders/{$order->id}",
                'order'
            );

            return $order->load(['sellerOrders.items', 'sellerOrders.store']);
        });
    }
}
