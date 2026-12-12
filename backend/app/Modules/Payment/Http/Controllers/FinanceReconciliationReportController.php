<?php

namespace App\Modules\Payment\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Category;
use App\Modules\Order\Models\ReturnRequest;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\FinancialAdjustment;
use App\Modules\Payment\Models\Reconciliation;
use App\Modules\Payment\Services\CommissionService;
use App\Modules\Payment\Services\ReconciliationService;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\Store;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class FinanceReconciliationReportController extends Controller
{
    use ApiResponse;

    private const REPORT_SELLER_STATUSES = [
        'accepted',
        'processing',
        'ready_to_ship',
        'shipped',
        'delivered',
        'completed',
        'refunded',
    ];

    public function __construct(
        protected ReconciliationService $reconciliationService,
        protected CommissionService $commissionService
    ) {}

    public function reconciliations(): JsonResponse
    {
        $runs = Reconciliation::with(['creator:id,name', 'resolver:id,name'])
            ->withCount('adjustments')
            ->latest('id')
            ->limit(30)
            ->get()
            ->map(fn (Reconciliation $r) => [
                'id' => $r->id,
                'reference_number' => $r->reference_number,
                'period_start' => $r->period_start?->toDateString(),
                'period_end' => $r->period_end?->toDateString(),
                'expected_payments_total' => (int) $r->expected_payments_total,
                'ledger_credits_total' => (int) $r->ledger_credits_total,
                'seller_payouts_total' => (int) $r->seller_payouts_total,
                'refunds_total' => (int) $r->refunds_total,
                'net_expected_cash' => (int) $r->net_expected_cash,
                'net_ledger_cash' => (int) $r->net_ledger_cash,
                'discrepancy_amount' => (int) $r->discrepancy_amount,
                'status' => $r->status,
                'notes' => $r->notes,
                'adjustments_count' => (int) $r->adjustments_count,
                'created_by_name' => $r->creator?->name ?? 'Finance',
                'resolved_by_name' => $r->resolver?->name,
                'resolved_at' => $r->resolved_at?->toISOString(),
                'created_at' => $r->created_at?->toISOString(),
            ]);

        $currentMonthPreview = $this->reconciliationService->previewPeriod(
            Carbon::now()->startOfMonth(),
            Carbon::now()
        );

        return $this->successResponse([
            'runs' => $runs,
            'current_preview' => $currentMonthPreview,
        ], 'Reconciliations retrieved');
    }

    public function previewReconciliation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period_start' => ['required', 'date'],
            'period_end' => ['required', 'date', 'after_or_equal:period_start'],
        ]);

        $preview = $this->reconciliationService->previewPeriod(
            Carbon::parse($validated['period_start']),
            Carbon::parse($validated['period_end'])
        );

        return $this->successResponse($preview, 'Reconciliation preview calculated');
    }

    public function storeReconciliation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period_start' => ['required', 'date'],
            'period_end' => ['required', 'date', 'after_or_equal:period_start'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'mark_resolved' => ['nullable', 'boolean'],
        ]);

        $run = $this->reconciliationService->createRun(
            Carbon::parse($validated['period_start']),
            Carbon::parse($validated['period_end']),
            $request->user()->id,
            $validated['notes'] ?? null,
            (bool) ($validated['mark_resolved'] ?? false)
        );

        return $this->successResponse([
            'id' => $run->id,
            'reference_number' => $run->reference_number,
            'period_start' => $run->period_start?->toDateString(),
            'period_end' => $run->period_end?->toDateString(),
            'expected_payments_total' => (int) $run->expected_payments_total,
            'ledger_credits_total' => (int) $run->ledger_credits_total,
            'seller_payouts_total' => (int) $run->seller_payouts_total,
            'refunds_total' => (int) $run->refunds_total,
            'net_expected_cash' => (int) $run->net_expected_cash,
            'net_ledger_cash' => (int) $run->net_ledger_cash,
            'discrepancy_amount' => (int) $run->discrepancy_amount,
            'status' => $run->status,
            'notes' => $run->notes,
        ], 'Hasil rekonsiliasi berhasil disimpan', 201);
    }

    public function showReconciliation(int $id): JsonResponse
    {
        $run = Reconciliation::with(['creator:id,name', 'resolver:id,name', 'adjustments.creator:id,name'])
            ->findOrFail($id);

        return $this->successResponse([
            'id' => $run->id,
            'reference_number' => $run->reference_number,
            'period_start' => $run->period_start?->toDateString(),
            'period_end' => $run->period_end?->toDateString(),
            'expected_payments_total' => (int) $run->expected_payments_total,
            'ledger_credits_total' => (int) $run->ledger_credits_total,
            'seller_payouts_total' => (int) $run->seller_payouts_total,
            'refunds_total' => (int) $run->refunds_total,
            'net_expected_cash' => (int) $run->net_expected_cash,
            'net_ledger_cash' => (int) $run->net_ledger_cash,
            'discrepancy_amount' => (int) $run->discrepancy_amount,
            'status' => $run->status,
            'notes' => $run->notes,
            'created_by_name' => $run->creator?->name ?? 'Finance',
            'resolved_by_name' => $run->resolver?->name,
            'resolved_at' => $run->resolved_at?->toISOString(),
            'created_at' => $run->created_at?->toISOString(),
            'adjustments' => $run->adjustments->map(fn (FinancialAdjustment $adj) => [
                'id' => $adj->id,
                'account_owner_type' => $adj->account_owner_type,
                'account_owner_id' => $adj->account_owner_id,
                'adjustment_type' => $adj->adjustment_type,
                'direction' => $adj->direction,
                'amount' => (int) $adj->amount,
                'reason' => $adj->reason,
                'created_by_name' => $adj->creator?->name ?? 'Finance',
                'created_at' => $adj->created_at?->toISOString(),
            ]),
        ], 'Reconciliation detail retrieved');
    }

    public function adjustments(): JsonResponse
    {
        $items = FinancialAdjustment::with(['creator:id,name', 'reconciliation:id,reference_number'])
            ->latest('id')
            ->limit(50)
            ->get()
            ->map(fn (FinancialAdjustment $adj) => [
                'id' => $adj->id,
                'reconciliation_id' => $adj->reconciliation_id,
                'reconciliation_ref' => $adj->reconciliation?->reference_number,
                'ledger_entry_id' => $adj->ledger_entry_id,
                'account_owner_type' => $adj->account_owner_type,
                'account_owner_id' => $adj->account_owner_id,
                'adjustment_type' => $adj->adjustment_type,
                'direction' => $adj->direction,
                'amount' => (int) $adj->amount,
                'reason' => $adj->reason,
                'created_by_name' => $adj->creator?->name ?? 'Finance',
                'created_at' => $adj->created_at?->toISOString(),
            ]);

        $sellers = Seller::with(['store:id,seller_id,name', 'user:id,name'])
            ->where('status', 'verified')
            ->get()
            ->map(fn (Seller $s) => [
                'id' => $s->id,
                'name' => $s->store?->name ?? $s->user?->name ?? "Seller #{$s->id}",
                'owner_name' => $s->user?->name ?? '-',
            ]);

        $reconciliations = Reconciliation::latest('id')->limit(20)->get(['id', 'reference_number', 'status']);

        return $this->successResponse([
            'adjustments' => $items,
            'options' => [
                'sellers' => $sellers,
                'reconciliations' => $reconciliations,
            ],
        ], 'Financial adjustments retrieved');
    }

    public function storeAdjustment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'reconciliation_id' => ['nullable', 'integer', 'exists:reconciliations,id'],
            'ledger_entry_id' => ['nullable', 'integer', 'exists:financial_ledger_entries,id'],
            'account_owner_type' => ['required', 'string', Rule::in(['platform', 'seller'])],
            'account_owner_id' => ['nullable', 'integer'],
            'adjustment_type' => ['required', 'string', Rule::in(['correction', 'reversal', 'manual_credit', 'manual_debit'])],
            'direction' => ['required', 'string', Rule::in(['credit', 'debit'])],
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'reason' => ['required', 'string', 'min:5', 'max:1000'],
            'resolve_reconciliation' => ['nullable', 'boolean'],
        ]);

        if ($validated['account_owner_type'] === 'seller') {
            $sellerExists = ! empty($validated['account_owner_id'])
                && Seller::where('id', $validated['account_owner_id'])->exists();
            if (! $sellerExists) {
                return $this->errorResponse('Pilih seller yang valid untuk penyesuaian saldo seller.', 422);
            }
        }

        $idempotencyKey = trim((string) $request->header('Idempotency-Key', '')) ?: null;

        try {
            $result = $this->reconciliationService->createAdjustment(
                $validated,
                $request->user()->id,
                $idempotencyKey
            );
        } catch (\Throwable $e) {
            $status = ($e->getCode() >= 400 && $e->getCode() < 500) ? (int) $e->getCode() : 422;

            return $this->errorResponse($e->getMessage(), $status);
        }

        $adjustment = $result['adjustment'];
        $statusCode = $result['duplicate'] ? 200 : 201;

        return $this->successResponse([
            'id' => $adjustment->id,
            'account_owner_type' => $adjustment->account_owner_type,
            'account_owner_id' => $adjustment->account_owner_id,
            'adjustment_type' => $adjustment->adjustment_type,
            'direction' => $adjustment->direction,
            'amount' => (int) $adjustment->amount,
            'reason' => $adjustment->reason,
            'created_by_name' => $adjustment->creator?->name ?? 'Finance',
            'created_at' => $adjustment->created_at?->toISOString(),
        ], $result['duplicate'] ? 'Penyesuaian sudah tercatat sebelumnya' : 'Penyesuaian buku besar berhasil dicatat secara append-only', $statusCode);
    }

    public function reports(Request $request): JsonResponse
    {
        $reportData = $this->buildReportDataset($request);

        return $this->successResponse($reportData, 'Financial report generated');
    }

    public function exportReportsCsv(Request $request): StreamedResponse
    {
        $reportData = $this->buildReportDataset($request);
        $filename = 'beliin-finance-report-'.date('Ymd-His').'.csv';

        return response()->streamDownload(function () use ($reportData) {
            $handle = fopen('php://output', 'w');
            // UTF-8 BOM for clean Excel rendering
            fwrite($handle, "\xEF\xBB\xBF");
            fputcsv($handle, [
                'No Sub-Order',
                'No Order',
                'Toko',
                'Status',
                'Subtotal Produk (IDR)',
                'Diskon (IDR)',
                'Ongkir (IDR)',
                'Komisi Platform (IDR)',
                'Biaya Layanan Order (IDR)',
                'Hak Bersih Seller (IDR)',
                'Tanggal',
            ]);

            foreach ($reportData['rows'] as $row) {
                fputcsv($handle, [
                    $this->safeCsvCell($row['seller_order_number']),
                    $this->safeCsvCell($row['order_number']),
                    $this->safeCsvCell($row['store_name']),
                    $this->safeCsvCell($row['seller_status']),
                    $row['gross_amount'],
                    $row['discount_amount'],
                    $row['shipping_amount'],
                    $row['commission_amount'],
                    $row['order_service_fee_amount'],
                    $row['seller_net_amount'],
                    $this->safeCsvCell($row['created_at'] ?? ''),
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function buildReportDataset(Request $request): array
    {
        $dateFrom = $request->input('date_from')
            ? Carbon::parse($request->input('date_from'))->startOfDay()
            : Carbon::now()->subDays(30)->startOfDay();
        $dateTo = $request->input('date_to')
            ? Carbon::parse($request->input('date_to'))->endOfDay()
            : Carbon::now()->endOfDay();

        $storeId = $request->integer('store_id') ?: null;
        $categoryId = $request->integer('category_id') ?: null;

        $query = SellerOrder::with([
            'order:id,order_number,service_fee_amount,order_status,created_at',
            'store:id,name',
            'items.product:id,category_id',
        ])
            ->whereIn('seller_status', self::REPORT_SELLER_STATUSES)
            ->whereBetween('created_at', [$dateFrom, $dateTo])
            ->latest('id');

        if ($storeId) {
            $query->where('store_id', $storeId);
        }

        if ($categoryId) {
            $query->whereHas('items.product', fn ($pq) => $pq->where('category_id', $categoryId));
        }

        $sellerOrders = $query->get();

        $rows = [];
        $grossTotal = 0;
        $commissionTotal = 0;
        $sellerNetTotal = 0;
        $shippingTotal = 0;
        $countedOrderIds = [];
        $serviceFeeTotal = 0;

        foreach ($sellerOrders as $so) {
            $gross = max(0, (int) $so->subtotal_amount - (int) $so->discount_amount);
            $commission = $this->commissionService->computeSellerOrderCommission($so);
            $net = max(0, $gross - $commission);

            $grossTotal += $gross;
            $commissionTotal += $commission;
            $sellerNetTotal += $net;
            $shippingTotal += (int) $so->shipping_amount;

            $orderServiceFee = (int) ($so->order?->service_fee_amount ?? 0);
            if ($so->order_id && ! isset($countedOrderIds[$so->order_id])) {
                $countedOrderIds[$so->order_id] = true;
                $serviceFeeTotal += $orderServiceFee;
            }

            $rows[] = [
                'id' => $so->id,
                'seller_order_number' => $so->seller_order_number,
                'order_number' => $so->order?->order_number ?? '-',
                'store_id' => $so->store_id,
                'store_name' => $so->store?->name ?? 'Toko',
                'seller_status' => $so->seller_status,
                'gross_amount' => $gross,
                'discount_amount' => (int) $so->discount_amount,
                'shipping_amount' => (int) $so->shipping_amount,
                'commission_amount' => $commission,
                'order_service_fee_amount' => $orderServiceFee,
                'seller_net_amount' => $net,
                'created_at' => $so->created_at?->toISOString(),
            ];
        }

        $refundTotal = (int) ReturnRequest::query()
            ->where('status', 'refunded')
            ->whereBetween('resolved_at', [$dateFrom, $dateTo])
            ->when($storeId, fn ($q) => $q->where('store_id', $storeId))
            ->sum('refund_amount');

        $payoutTotal = (int) \App\Modules\Seller\Models\SellerPayout::query()
            ->where('status', 'completed')
            ->whereBetween('processed_at', [$dateFrom, $dateTo])
            ->when($storeId, function ($q) use ($storeId) {
                $q->whereHas('seller.store', fn ($sq) => $sq->where('id', $storeId));
            })
            ->sum('net_amount');

        return [
            'filters' => [
                'date_from' => $dateFrom->toDateString(),
                'date_to' => $dateTo->toDateString(),
                'store_id' => $storeId,
                'category_id' => $categoryId,
            ],
            'totals' => [
                'orders_count' => count($rows),
                'gross_sales_total' => $grossTotal,
                'commission_total' => $commissionTotal,
                'service_fee_total' => $serviceFeeTotal,
                'platform_revenue_total' => $commissionTotal + $serviceFeeTotal,
                'shipping_total' => $shippingTotal,
                'seller_net_total' => $sellerNetTotal,
                'refund_total' => $refundTotal,
                'payout_total' => $payoutTotal,
            ],
            'rows' => $rows,
            'options' => [
                'stores' => Store::orderBy('name')->get(['id', 'name']),
                'categories' => Category::orderBy('name')->get(['id', 'name']),
            ],
        ];
    }

    private function safeCsvCell(string $value): string
    {
        if (preg_match('/^[=+\-@]/', $value) === 1) {
            return "'".$value;
        }

        return $value;
    }
}
