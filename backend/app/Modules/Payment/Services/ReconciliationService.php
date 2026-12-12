<?php

namespace App\Modules\Payment\Services;

use App\Modules\Order\Models\ReturnRequest;
use App\Modules\Payment\Models\FinancialAdjustment;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Payment\Models\Payment;
use App\Modules\Payment\Models\Reconciliation;
use App\Modules\Seller\Models\SellerPayout;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ReconciliationService
{
    private const PLATFORM_CASH_ENTRY_TYPES = [
        'payment_received',
        'seller_payout',
        'refund',
        'adjustment',
    ];

    /**
     * Compute expected vs ledger cash reconciliation figures for an inclusive date range.
     *
     * @return array<string, mixed>
     */
    public function previewPeriod(Carbon $start, Carbon $end): array
    {
        $from = $start->copy()->startOfDay();
        $to = $end->copy()->endOfDay();

        // Include paid payments even if later transitioned to refunded, because paid_at records original cash receipt.
        $expectedPaymentsTotal = (int) Payment::query()
            ->whereNotNull('paid_at')
            ->whereBetween('paid_at', [$from, $to])
            ->sum('amount');

        $sellerPayoutsTotal = (int) SellerPayout::query()
            ->where('status', 'completed')
            ->whereNotNull('processed_at')
            ->whereBetween('processed_at', [$from, $to])
            ->sum('net_amount');

        $refundsTotal = (int) ReturnRequest::query()
            ->where('status', 'refunded')
            ->whereNotNull('resolved_at')
            ->whereBetween('resolved_at', [$from, $to])
            ->sum('refund_amount');

        $netExpectedCash = $expectedPaymentsTotal - $sellerPayoutsTotal - $refundsTotal;

        $ledgerQuery = FinancialLedgerEntry::query()
            ->whereBetween('created_at', [$from, $to])
            ->whereIn('entry_type', self::PLATFORM_CASH_ENTRY_TYPES)
            ->where(function ($q) {
                $q->where('entry_type', '!=', 'adjustment')
                    ->orWhere('account_owner_type', 'platform');
            });

        $ledgerCreditsTotal = (int) (clone $ledgerQuery)->where('direction', 'credit')->sum('amount');
        $ledgerDebitsTotal = (int) (clone $ledgerQuery)->where('direction', 'debit')->sum('amount');
        $netLedgerCash = $ledgerCreditsTotal - $ledgerDebitsTotal;

        $discrepancyAmount = $netExpectedCash - $netLedgerCash;

        return [
            'period_start' => $from->toDateString(),
            'period_end' => $to->toDateString(),
            'expected_payments_total' => $expectedPaymentsTotal,
            'ledger_credits_total' => $ledgerCreditsTotal,
            'ledger_debits_total' => $ledgerDebitsTotal,
            'seller_payouts_total' => $sellerPayoutsTotal,
            'refunds_total' => $refundsTotal,
            'net_expected_cash' => $netExpectedCash,
            'net_ledger_cash' => $netLedgerCash,
            'discrepancy_amount' => $discrepancyAmount,
            'status' => $discrepancyAmount === 0 ? 'matched' : 'discrepancy',
        ];
    }

    /**
     * Persist a reconciliation snapshot run for the specified period.
     */
    public function createRun(Carbon $start, Carbon $end, int $actorId, ?string $notes = null, bool $markResolved = false): Reconciliation
    {
        $preview = $this->previewPeriod($start, $end);
        $status = $markResolved ? 'resolved' : $preview['status'];

        return Reconciliation::create([
            'reference_number' => 'REC-'.date('Ymd').'-'.strtoupper(Str::random(6)),
            'period_start' => $preview['period_start'],
            'period_end' => $preview['period_end'],
            'expected_payments_total' => $preview['expected_payments_total'],
            'ledger_credits_total' => $preview['ledger_credits_total'],
            'seller_payouts_total' => $preview['seller_payouts_total'],
            'refunds_total' => $preview['refunds_total'],
            'net_expected_cash' => $preview['net_expected_cash'],
            'net_ledger_cash' => $preview['net_ledger_cash'],
            'discrepancy_amount' => $preview['discrepancy_amount'],
            'status' => $status,
            'notes' => $notes,
            'created_by' => $actorId,
            'resolved_by' => $status === 'resolved' ? $actorId : null,
            'resolved_at' => $status === 'resolved' ? now() : null,
        ]);
    }

    /**
     * Create an append-only FinancialAdjustment and matching FinancialLedgerEntry atomically.
     */
    public function createAdjustment(array $data, int $actorId): FinancialAdjustment
    {
        return DB::transaction(function () use ($data, $actorId) {
            $ownerType = $data['account_owner_type'] ?? 'platform';
            $ownerId = $ownerType === 'seller' ? (int) $data['account_owner_id'] : 1;

            $adjustment = FinancialAdjustment::create([
                'reconciliation_id' => $data['reconciliation_id'] ?? null,
                'ledger_entry_id' => $data['ledger_entry_id'] ?? null,
                'account_owner_type' => $ownerType,
                'account_owner_id' => $ownerId,
                'adjustment_type' => $data['adjustment_type'],
                'direction' => $data['direction'],
                'amount' => (int) $data['amount'],
                'reason' => trim((string) $data['reason']),
                'created_by' => $actorId,
                'created_at' => now(),
            ]);

            FinancialLedgerEntry::create([
                'order_id' => null,
                'seller_order_id' => null,
                'account_owner_type' => $ownerType,
                'account_owner_id' => $ownerId,
                'entry_type' => 'adjustment',
                'direction' => $data['direction'],
                'amount' => (int) $data['amount'],
                'currency' => 'IDR',
                'idempotency_key' => "LEDGER-ADJ-{$adjustment->id}-".strtoupper(Str::random(6)),
                'created_at' => now(),
            ]);

            if (! empty($data['reconciliation_id']) && ! empty($data['resolve_reconciliation'])) {
                Reconciliation::where('id', $data['reconciliation_id'])->update([
                    'status' => 'resolved',
                    'resolved_by' => $actorId,
                    'resolved_at' => now(),
                ]);
            }

            return $adjustment->load(['creator:id,name', 'reconciliation:id,reference_number']);
        });
    }
}
