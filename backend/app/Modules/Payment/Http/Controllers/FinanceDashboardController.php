<?php

namespace App\Modules\Payment\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Auth\Models\UserNotification;
use App\Modules\Order\Models\Order;
use App\Modules\Order\Models\ReturnRequest;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Payment\Services\CommissionService;
use App\Modules\Payment\Services\FinancialPolicyService;
use App\Modules\Seller\Models\SellerPayout;
use App\Modules\Shipping\Models\Shipment;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FinanceDashboardController extends Controller
{
    use ApiResponse;

    private const PAID_SELLER_STATUSES = [
        'accepted',
        'processing',
        'ready_to_ship',
        'shipped',
        'delivered',
        'completed',
    ];

    public function __construct(
        protected ?FinancialPolicyService $policyService = null,
        protected ?CommissionService $commissionService = null
    ) {
        $this->policyService ??= app(FinancialPolicyService::class);
        $this->commissionService ??= app(CommissionService::class);
    }

    public function overview(): JsonResponse
    {
        $policy = $this->policyService->getActivePolicy();
        $paidOrdersQuery = Order::whereIn('order_status', ['processing', 'completed']);
        $totalPaymentReceived = (int) (clone $paidOrdersQuery)->sum('total_amount');
        $serviceFeesCollected = (int) (clone $paidOrdersQuery)->sum('service_fee_amount');

        $paidSellerOrders = SellerOrder::whereIn('seller_status', self::PAID_SELLER_STATUSES)->get();
        $grossMerchantSales = (int) $paidSellerOrders
            ->sum(fn (SellerOrder $so) => max(0, $so->subtotal_amount - $so->discount_amount));

        $commissionFromSales = (int) $paidSellerOrders
            ->sum(fn (SellerOrder $so) => $this->commissionService->computeSellerOrderCommission($so));
        $payoutFeesCollected = (int) SellerPayout::where('status', 'completed')->sum('fee_amount');
        $walkInShippingRevenue = (int) Shipment::where('shipment_type', 'walk_in')
            ->where('walk_in_payment_status', 'paid')
            ->sum('shipping_cost_amount');
        $totalPlatformRevenue = $commissionFromSales + $serviceFeesCollected + $payoutFeesCollected + $walkInShippingRevenue;

        $totalSellerPayouts = (int) SellerPayout::where('status', 'completed')->sum('net_amount');
        $pendingPayoutsCount = SellerPayout::where('status', 'pending')->count();
        $totalRefunded = (int) ReturnRequest::where('status', 'refunded')->sum('refund_amount');
        $pendingRefundAmount = (int) ReturnRequest::where('status', 'seller_approved')->sum('refund_amount');
        $pendingReturnsCount = ReturnRequest::where('status', 'seller_approved')->count();
        $ledgerCount = FinancialLedgerEntry::count();

        $netPlatformCash = max(0, $totalPaymentReceived + $walkInShippingRevenue - $totalSellerPayouts - $totalRefunded);

        // 6-month financial trend
        $monthlySeries = [];
        for ($i = 5; $i >= 0; $i--) {
            $start = Carbon::now()->subMonths($i)->startOfMonth();
            $end = $start->copy()->endOfMonth();

            $monthReceived = (int) Order::whereIn('order_status', ['processing', 'completed'])
                ->whereBetween('created_at', [$start, $end])
                ->sum('total_amount');
            $monthPayouts = (int) SellerPayout::where('status', 'completed')
                ->whereBetween('created_at', [$start, $end])
                ->sum('net_amount');
            $monthRefunds = (int) ReturnRequest::where('status', 'refunded')
                ->whereBetween('resolved_at', [$start, $end])
                ->sum('refund_amount');

            $monthlySeries[] = [
                'month' => $start->translatedFormat('M'),
                'received' => $monthReceived,
                'payouts' => $monthPayouts,
                'refunds' => $monthRefunds,
            ];
        }

        return $this->successResponse([
            'summary' => [
                'total_payment_received' => $totalPaymentReceived,
                'gross_merchant_sales' => $grossMerchantSales,
                'commission_from_sales' => $commissionFromSales,
                'service_fees_collected' => $serviceFeesCollected,
                'payout_fees_collected' => $payoutFeesCollected,
                'walk_in_shipping_revenue' => $walkInShippingRevenue,
                'total_platform_revenue' => $totalPlatformRevenue,
                'total_seller_payouts' => $totalSellerPayouts,
                'pending_payouts_count' => $pendingPayoutsCount,
                'total_refunded' => $totalRefunded,
                'pending_refund_amount' => $pendingRefundAmount,
                'pending_returns_count' => $pendingReturnsCount,
                'net_platform_cash' => $netPlatformCash,
                'ledger_entries_count' => $ledgerCount,
                'commission_mode' => $policy->commission_mode,
                'global_commission_rate' => $this->commissionService->getActiveGlobalRateDecimal(),
            ],
            'monthly_series' => $monthlySeries,
        ], 'Platform finance overview retrieved');
    }

    public function ledger(Request $request): JsonResponse
    {
        $query = FinancialLedgerEntry::with(['order:id,order_number', 'sellerOrder:id,seller_order_number,store_id', 'sellerOrder.store:id,name'])
            ->orderByDesc('id');

        if ($entryType = $request->input('entry_type')) {
            $query->where('entry_type', $entryType);
        }

        if ($direction = $request->input('direction')) {
            $query->where('direction', $direction);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('idempotency_key', 'like', "%{$search}%")
                    ->orWhereHas('order', fn ($oq) => $oq->where('order_number', 'like', "%{$search}%"));
            });
        }

        $entries = $query->paginate(30);

        return $this->successResponse(
            $entries->getCollection()->map(fn (FinancialLedgerEntry $entry) => [
                'id' => $entry->id,
                'entry_type' => $entry->entry_type,
                'direction' => $entry->direction,
                'account_owner_type' => $entry->account_owner_type,
                'account_owner_id' => $entry->account_owner_id,
                'amount' => (int) $entry->amount,
                'currency' => $entry->currency,
                'idempotency_key' => $entry->idempotency_key,
                'order_number' => $entry->order?->order_number,
                'seller_order_number' => $entry->sellerOrder?->seller_order_number,
                'store_name' => $entry->sellerOrder?->store?->name,
                'created_at' => $entry->created_at?->toISOString(),
            ]),
            'Financial ledger retrieved',
            200,
            [
                'current_page' => $entries->currentPage(),
                'total' => $entries->total(),
                'per_page' => $entries->perPage(),
                'last_page' => $entries->lastPage(),
            ]
        );
    }

    public function payouts(Request $request): JsonResponse
    {
        $query = SellerPayout::with(['seller.user:id,name,email', 'seller.store:id,seller_id,name', 'payoutAccount'])
            ->latest();

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $payouts = $query->paginate(30);

        return $this->successResponse(
            $payouts->getCollection()->map(fn (SellerPayout $p) => [
                'id' => $p->id,
                'reference_number' => $p->reference_number,
                'store_name' => $p->seller?->store?->name ?? 'Toko Seller',
                'seller_name' => $p->seller?->user?->name ?? '-',
                'amount' => (int) $p->amount,
                'fee_amount' => (int) $p->fee_amount,
                'net_amount' => (int) $p->net_amount,
                'status' => $p->status,
                'notes' => $p->notes,
                'account_summary' => $p->payoutAccount
                    ? "{$p->payoutAccount->provider_name} ({$p->payoutAccount->account_number_masked})"
                    : '-',
                'processed_at' => $p->processed_at?->toISOString(),
                'created_at' => $p->created_at?->toISOString(),
            ]),
            'Seller payouts retrieved',
            200,
            [
                'current_page' => $payouts->currentPage(),
                'total' => $payouts->total(),
                'per_page' => $payouts->perPage(),
                'last_page' => $payouts->lastPage(),
            ]
        );
    }

    public function showPayout(int $id): JsonResponse
    {
        $p = SellerPayout::with(['seller.user:id,name,email', 'seller.store:id,seller_id,name', 'payoutAccount'])
            ->findOrFail($id);

        return $this->successResponse([
            'id' => $p->id,
            'reference_number' => $p->reference_number,
            'store_name' => $p->seller?->store?->name ?? 'Toko Seller',
            'seller_name' => $p->seller?->user?->name ?? '-',
            'seller_email' => $p->seller?->user?->email ?? '-',
            'amount' => (int) $p->amount,
            'fee_amount' => (int) $p->fee_amount,
            'net_amount' => (int) $p->net_amount,
            'status' => $p->status,
            'notes' => $p->notes,
            'account_type' => $p->payoutAccount?->account_type,
            'provider_name' => $p->payoutAccount?->provider_name,
            'holder_name' => $p->payoutAccount?->holder_name,
            'account_summary' => $p->payoutAccount
                ? "{$p->payoutAccount->provider_name} ({$p->payoutAccount->account_number_masked})"
                : '-',
            'processed_at' => $p->processed_at?->toISOString(),
            'created_at' => $p->created_at?->toISOString(),
        ], 'Payout detail retrieved');
    }

    public function approvePayout(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        return DB::transaction(function () use ($id, $validated) {
            $payout = SellerPayout::with('seller')->lockForUpdate()->findOrFail($id);

            if ($payout->status !== 'pending') {
                return $this->errorResponse('Hanya pengajuan payout berstatus pending yang dapat disetujui.', 422);
            }

            $payout->update([
                'status' => 'completed',
                'notes' => isset($validated['notes']) && trim($validated['notes']) !== ''
                    ? trim($validated['notes'])
                    : ($payout->notes ?: 'Disetujui dan dicairkan oleh tim Finance.'),
                'processed_at' => now(),
            ]);

            FinancialLedgerEntry::firstOrCreate(
                ['idempotency_key' => "LEDGER-{$payout->reference_number}"],
                [
                    'account_owner_type' => 'seller',
                    'account_owner_id' => $payout->seller_id,
                    'entry_type' => 'seller_payout',
                    'direction' => 'debit',
                    'amount' => (int) $payout->net_amount,
                    'currency' => 'IDR',
                    'created_at' => now(),
                ]
            );

            if ($payout->seller?->user_id) {
                UserNotification::notify(
                    $payout->seller->user_id,
                    'Penarikan Dana Disetujui',
                    "Pengajuan penarikan {$payout->reference_number} sebesar Rp ".number_format($payout->net_amount, 0, ',', '.').' telah dicairkan oleh tim Finance.',
                    '/seller/dashboard?tab=finance',
                    'success'
                );
            }

            return $this->successResponse([
                'id' => $payout->id,
                'status' => $payout->status,
                'processed_at' => $payout->processed_at?->toISOString(),
            ], 'Pencairan dana seller disetujui dan dicatat ke buku besar');
        });
    }

    public function rejectPayout(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'notes' => ['required', 'string', 'min:5', 'max:255'],
        ]);

        return DB::transaction(function () use ($id, $validated) {
            $payout = SellerPayout::with('seller')->lockForUpdate()->findOrFail($id);

            if ($payout->status !== 'pending') {
                return $this->errorResponse('Hanya pengajuan payout berstatus pending yang dapat ditolak.', 422);
            }

            $payout->update([
                'status' => 'rejected',
                'notes' => trim($validated['notes']),
                'processed_at' => now(),
            ]);

            if ($payout->seller?->user_id) {
                UserNotification::notify(
                    $payout->seller->user_id,
                    'Penarikan Dana Ditolak',
                    "Pengajuan penarikan {$payout->reference_number} ditolak: {$payout->notes}. Saldo telah dikembalikan ke saldo siap tarik Anda.",
                    '/seller/dashboard?tab=finance',
                    'warning'
                );
            }

            return $this->successResponse([
                'id' => $payout->id,
                'status' => $payout->status,
                'notes' => $payout->notes,
                'processed_at' => $payout->processed_at?->toISOString(),
            ], 'Pengajuan payout seller ditolak dan saldo dikembalikan');
        });
    }

    public function showReturn(int $id): JsonResponse
    {
        $r = ReturnRequest::with([
            'buyer:id,name,email',
            'store:id,name',
            'order:id,order_number',
            'sellerOrder:id,seller_order_number,seller_status',
            'moderator:id,name',
            'resolver:id,name',
        ])->findOrFail($id);

        return $this->successResponse([
            'id' => $r->id,
            'return_number' => $r->return_number,
            'order_id' => $r->order_id,
            'order_number' => $r->order?->order_number,
            'seller_order_id' => $r->seller_order_id,
            'seller_order_number' => $r->sellerOrder?->seller_order_number,
            'buyer_name' => $r->buyer?->name ?? '-',
            'buyer_email' => $r->buyer?->email,
            'store_name' => $r->store?->name ?? '-',
            'reason_code' => $r->reason_code,
            'reason_detail' => $r->reason_detail,
            'evidence_image' => $r->evidence_image,
            'refund_amount' => (int) $r->refund_amount,
            'status' => $r->status,
            'moderator_name' => $r->moderator?->name,
            'moderator_note' => $r->moderator_note,
            'moderator_reviewed_at' => $r->moderator_reviewed_at?->toISOString(),
            'seller_note' => $r->seller_note,
            'finance_note' => $r->finance_note,
            'resolved_by_name' => $r->resolver?->name,
            'resolved_at' => $r->resolved_at?->toISOString(),
            'created_at' => $r->created_at?->toISOString(),
        ], 'Platform return request retrieved');
    }

    public function returns(Request $request): JsonResponse
    {
        $query = ReturnRequest::with([
            'buyer:id,name,email',
            'store:id,name',
            'order:id,order_number',
            'sellerOrder:id,seller_order_number,seller_status',
            'moderator:id,name',
            'resolver:id,name',
        ])->latest();

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('return_number', 'like', "%{$search}%")
                    ->orWhereHas('order', fn ($oq) => $oq->where('order_number', 'like', "%{$search}%"))
                    ->orWhereHas('store', fn ($sq) => $sq->where('name', 'like', "%{$search}%"));
            });
        }

        $returns = $query->paginate(30);

        return $this->successResponse(
            $returns->getCollection()->map(fn (ReturnRequest $r) => [
                'id' => $r->id,
                'return_number' => $r->return_number,
                'order_id' => $r->order_id,
                'order_number' => $r->order?->order_number,
                'seller_order_id' => $r->seller_order_id,
                'seller_order_number' => $r->sellerOrder?->seller_order_number,
                'buyer_name' => $r->buyer?->name ?? '-',
                'buyer_email' => $r->buyer?->email,
                'store_name' => $r->store?->name ?? '-',
                'reason_code' => $r->reason_code,
                'reason_detail' => $r->reason_detail,
                'evidence_image' => $r->evidence_image,
                'refund_amount' => (int) $r->refund_amount,
                'status' => $r->status,
                'moderator_name' => $r->moderator?->name,
                'moderator_note' => $r->moderator_note,
                'moderator_reviewed_at' => $r->moderator_reviewed_at?->toISOString(),
                'seller_note' => $r->seller_note,
                'finance_note' => $r->finance_note,
                'resolved_by_name' => $r->resolver?->name,
                'resolved_at' => $r->resolved_at?->toISOString(),
                'created_at' => $r->created_at?->toISOString(),
            ]),
            'Platform return requests retrieved',
            200,
            [
                'current_page' => $returns->currentPage(),
                'total' => $returns->total(),
                'per_page' => $returns->perPage(),
                'last_page' => $returns->lastPage(),
            ]
        );
    }

    public function resolveReturn(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'action' => ['required', 'string', 'in:refund,reject'],
            'finance_note' => ['nullable', 'string', 'max:1000'],
        ]);

        return DB::transaction(function () use ($request, $id, $validated) {
            $returnRequest = ReturnRequest::with(['order.payment', 'sellerOrder'])
                ->lockForUpdate()
                ->findOrFail($id);

            if (in_array($returnRequest->status, ['refunded', 'closed'], true)) {
                return $this->errorResponse('Pengajuan retur ini sudah selesai diproses.', 422, null, 'ALREADY_RESOLVED');
            }

            if ($returnRequest->status !== 'seller_approved') {
                return $this->errorResponse(
                    'Pencairan dana retur hanya dapat diproses setelah lolos verifikasi Moderator dan disetujui Toko/Seller.',
                    422,
                    null,
                    'RETURN_NOT_READY_FOR_FINANCE'
                );
            }

            if ($validated['action'] === 'refund') {
                $returnRequest->update([
                    'status' => 'refunded',
                    'finance_note' => isset($validated['finance_note']) ? trim($validated['finance_note']) : 'Refund dana dicairkan ke pembeli.',
                    'resolved_by' => $request->user()->id,
                    'resolved_at' => now(),
                ]);

                if ($returnRequest->sellerOrder) {
                    $returnRequest->sellerOrder->update([
                        'seller_status' => 'refunded',
                        'cancelled_at' => now(),
                    ]);
                }

                // If all seller orders on parent order are refunded/cancelled, mark payment refunded
                $order = $returnRequest->order;
                if ($order) {
                    $hasNonRefunded = $order->sellerOrders()
                        ->whereNotIn('seller_status', ['refunded', 'cancelled'])
                        ->exists();

                    if (! $hasNonRefunded && $order->payment && $order->payment->status === 'paid') {
                        $order->payment->update(['status' => 'refunded']);
                    }
                }

                FinancialLedgerEntry::firstOrCreate(
                    ['idempotency_key' => "LEDGER-REFUND-{$returnRequest->return_number}"],
                    [
                        'order_id' => $returnRequest->order_id,
                        'seller_order_id' => $returnRequest->seller_order_id,
                        'account_owner_type' => 'platform',
                        'account_owner_id' => 1,
                        'entry_type' => 'refund',
                        'direction' => 'debit',
                        'amount' => $returnRequest->refund_amount,
                        'currency' => 'IDR',
                        'created_at' => now(),
                    ]
                );

                UserNotification::notify(
                    $returnRequest->buyer_id,
                    'Dana Refund Telah Dicairkan',
                    "Pengembalian dana untuk {$returnRequest->return_number} sebesar Rp ".number_format($returnRequest->refund_amount, 0, ',', '.').' telah diproses oleh tim Finance.',
                    "/orders/{$returnRequest->order_id}",
                    'success'
                );

                return $this->successResponse([
                    'id' => $returnRequest->id,
                    'status' => $returnRequest->status,
                    'refund_amount' => (int) $returnRequest->refund_amount,
                    'resolved_at' => $returnRequest->resolved_at?->toISOString(),
                ], 'Refund dana berhasil diproses dan dicatat di buku besar platform.');
            }

            $returnRequest->update([
                'status' => 'closed',
                'finance_note' => isset($validated['finance_note']) ? trim($validated['finance_note']) : 'Klaim retur ditutup oleh tim Finance.',
                'resolved_by' => $request->user()->id,
                'resolved_at' => now(),
            ]);

            return $this->successResponse([
                'id' => $returnRequest->id,
                'status' => $returnRequest->status,
                'resolved_at' => $returnRequest->resolved_at?->toISOString(),
            ], 'Pengajuan retur ditutup oleh tim Finance.');
        });
    }
}
