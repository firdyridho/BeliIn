<?php

namespace App\Modules\Seller\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Order\Models\SellerOrder;
use App\Modules\Payment\Models\FinancialLedgerEntry;
use App\Modules\Seller\Models\Seller;
use App\Modules\Seller\Models\SellerPayout;
use App\Modules\Seller\Models\SellerPayoutAccount;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SellerFinanceController extends Controller
{
    use ApiResponse;

    private const COMMISSION_RATE = 0.05;

    private const PAID_STATUSES = [
        'accepted',
        'processing',
        'ready_to_ship',
        'shipped',
        'delivered',
        'completed',
    ];

    private const SETTLED_STATUSES = [
        'delivered',
        'completed',
    ];

    public function summary(Request $request): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller || ! $seller->store) {
            return $this->errorResponse('Store not found', 404, null, 'STORE_NOT_FOUND');
        }

        $metrics = $this->computeSellerFinancials($seller);

        $payoutAccounts = $seller->payoutAccounts()
            ->where('status', 'active')
            ->orderByDesc('is_default')
            ->latest()
            ->get();

        $payouts = $seller->payouts()
            ->with('payoutAccount')
            ->latest()
            ->limit(20)
            ->get();

        // Build 6-month revenue vs net profit series
        $orders = $metrics['orders'];
        $monthlySeries = [];
        for ($i = 5; $i >= 0; $i--) {
            $monthStart = Carbon::now()->subMonths($i)->startOfMonth();
            $monthEnd = $monthStart->copy()->endOfMonth();

            $monthOrders = $orders->filter(
                fn (SellerOrder $o) => $o->created_at && $o->created_at->between($monthStart, $monthEnd)
            );

            $monthGross = $monthOrders->sum(
                fn (SellerOrder $o) => max(0, $o->subtotal_amount - $o->discount_amount)
            );
            $monthCommission = (int) round($monthGross * self::COMMISSION_RATE);
            $monthNet = max(0, $monthGross - $monthCommission);

            $monthlySeries[] = [
                'month' => $monthStart->translatedFormat('M'),
                'gross_revenue' => (int) $monthGross,
                'net_profit' => (int) $monthNet,
                'orders_count' => $monthOrders->count(),
            ];
        }

        // Combined recent financial activities (order profits + payouts)
        $orderActivities = $orders->take(10)->map(function (SellerOrder $o) {
            $gross = max(0, $o->subtotal_amount - $o->discount_amount);
            $commission = (int) round($gross * self::COMMISSION_RATE);
            $net = max(0, $gross - $commission);
            $isSettled = in_array($o->seller_status, self::SETTLED_STATUSES, true);

            return [
                'id' => "order-{$o->id}",
                'type' => 'sale',
                'reference' => $o->seller_order_number,
                'title' => 'Penjualan Pesanan',
                'gross_amount' => (int) $gross,
                'commission_amount' => $commission,
                'net_amount' => $net,
                'status' => $isSettled ? 'settled' : 'pending_settlement',
                'order_status' => $o->seller_status,
                'created_at' => $o->created_at?->toISOString(),
            ];
        });

        $payoutActivities = $payouts->take(10)->map(function (SellerPayout $p) {
            return [
                'id' => "payout-{$p->id}",
                'type' => 'payout',
                'reference' => $p->reference_number,
                'title' => 'Penarikan ke '.($p->payoutAccount?->provider_name ?? 'Rekening').' ('.($p->payoutAccount?->account_number_masked ?? '').')',
                'gross_amount' => (int) $p->amount,
                'commission_amount' => (int) $p->fee_amount,
                'net_amount' => -(int) $p->net_amount,
                'status' => $p->status,
                'order_status' => $p->status,
                'created_at' => $p->created_at?->toISOString(),
            ];
        });

        $recentTransactions = $orderActivities
            ->concat($payoutActivities)
            ->sortByDesc('created_at')
            ->values()
            ->take(15);

        return $this->successResponse([
            'summary' => [
                'gross_revenue' => $metrics['gross_revenue'],
                'platform_commission' => $metrics['platform_commission'],
                'commission_rate' => self::COMMISSION_RATE,
                'net_profit' => $metrics['net_profit'],
                'settled_net_profit' => $metrics['settled_net'],
                'pending_balance' => $metrics['pending_balance'],
                'total_withdrawn' => $metrics['total_withdrawn'],
                'available_balance' => $metrics['available_balance'],
                'has_payout_account' => $payoutAccounts->isNotEmpty(),
            ],
            'monthly_series' => $monthlySeries,
            'payout_accounts' => $payoutAccounts,
            'payouts' => $payouts,
            'recent_transactions' => $recentTransactions,
        ], 'Seller finance summary retrieved');
    }

    public function payoutAccounts(Request $request): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller) {
            return $this->errorResponse('Seller not found', 404);
        }

        $accounts = $seller->payoutAccounts()
            ->where('status', 'active')
            ->orderByDesc('is_default')
            ->latest()
            ->get();

        return $this->successResponse($accounts, 'Payout accounts retrieved');
    }

    public function storePayoutAccount(Request $request): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller || ! $seller->isVerified()) {
            return $this->errorResponse('Hanya seller terverifikasi yang dapat menambahkan kartu atau rekening', 403);
        }

        $validated = $request->validate([
            'account_type' => ['required', 'string', 'in:card,bank'],
            'provider_name' => ['required', 'string', 'max:60'],
            'holder_name' => ['required', 'string', 'max:120'],
            'account_number' => ['required', 'string', 'min:8', 'max:24'],
            'expiry_month' => ['nullable', 'string', 'max:2'],
            'expiry_year' => ['nullable', 'string', 'max:2'],
            'card_theme' => ['nullable', 'string', 'in:dark,blue,emerald,amber'],
            'is_default' => ['nullable', 'boolean'],
        ]);

        $digitsOnly = preg_replace('/\D+/', '', $validated['account_number']);
        if (strlen($digitsOnly) < 8) {
            return $this->errorResponse('Nomor kartu atau rekening minimal 8 digit angka', 422, [
                'account_number' => ['Nomor kartu atau rekening minimal 8 digit angka'],
            ]);
        }

        $last4 = substr($digitsOnly, -4);
        $masked = $validated['account_type'] === 'card'
            ? "**** **** **** {$last4}"
            : '**** '.substr($digitsOnly, -4);

        $account = DB::transaction(function () use ($seller, $validated, $masked, $last4) {
            $hasExisting = $seller->payoutAccounts()->where('status', 'active')->exists();
            $makeDefault = ($validated['is_default'] ?? false) || ! $hasExisting;

            if ($makeDefault) {
                $seller->payoutAccounts()->update(['is_default' => false]);
            }

            return SellerPayoutAccount::create([
                'seller_id' => $seller->id,
                'account_type' => $validated['account_type'],
                'provider_name' => trim($validated['provider_name']),
                'holder_name' => strtoupper(trim($validated['holder_name'])),
                'account_number_masked' => $masked,
                'account_number_last4' => $last4,
                'expiry_month' => $validated['expiry_month'] ?? null,
                'expiry_year' => $validated['expiry_year'] ?? null,
                'card_theme' => $validated['card_theme'] ?? 'dark',
                'is_default' => $makeDefault,
                'status' => 'active',
            ]);
        });

        return $this->successResponse($account, 'Kartu / rekening berhasil ditambahkan', 201);
    }

    public function setDefaultPayoutAccount(Request $request, int $id): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller) {
            return $this->errorResponse('Seller not found', 404);
        }

        $account = $seller->payoutAccounts()->where('status', 'active')->findOrFail($id);

        DB::transaction(function () use ($seller, $account) {
            $seller->payoutAccounts()->update(['is_default' => false]);
            $account->update(['is_default' => true]);
        });

        return $this->successResponse($account->fresh(), 'Kartu / rekening utama diperbarui');
    }

    public function destroyPayoutAccount(Request $request, int $id): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller) {
            return $this->errorResponse('Seller not found', 404);
        }

        $account = $seller->payoutAccounts()->where('status', 'active')->findOrFail($id);

        DB::transaction(function () use ($seller, $account) {
            $wasDefault = $account->is_default;
            if ($account->payouts()->exists()) {
                $account->update(['status' => 'inactive', 'is_default' => false]);
            } else {
                $account->delete();
            }

            if ($wasDefault) {
                $next = $seller->payoutAccounts()->where('status', 'active')->latest()->first();
                if ($next) {
                    $next->update(['is_default' => true]);
                }
            }
        });

        return $this->successResponse(null, 'Kartu / rekening berhasil dihapus');
    }

    public function requestPayout(Request $request): JsonResponse
    {
        $seller = $request->user()->seller;
        if (! $seller || ! $seller->isVerified() || ! $seller->store) {
            return $this->errorResponse('Hanya seller terverifikasi yang dapat menarik dana', 403);
        }

        $hasAccount = $seller->payoutAccounts()->where('status', 'active')->exists();
        if (! $hasAccount) {
            return $this->errorResponse(
                'Tambahkan kartu atau rekening bank Anda terlebih dahulu sebelum menarik keuntungan.',
                422,
                null,
                'NO_PAYOUT_ACCOUNT'
            );
        }

        $validated = $request->validate([
            'payout_account_id' => ['required', 'integer'],
            'amount' => ['required', 'integer', 'min:10000'],
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        $account = $seller->payoutAccounts()
            ->where('status', 'active')
            ->find($validated['payout_account_id']);

        if (! $account) {
            return $this->errorResponse('Kartu atau rekening tujuan tidak valid', 422);
        }

        return DB::transaction(function () use ($seller, $account, $validated) {
            Seller::where('id', $seller->id)->lockForUpdate()->first();

            $metrics = $this->computeSellerFinancials($seller);
            $amount = (int) $validated['amount'];

            if ($amount > $metrics['available_balance']) {
                return $this->errorResponse(
                    'Saldo siap tarik tidak mencukupi. Maksimal penarikan saat ini adalah Rp '.number_format($metrics['available_balance'], 0, ',', '.'),
                    422,
                    ['amount' => ['Saldo siap tarik tidak mencukupi']],
                    'INSUFFICIENT_BALANCE'
                );
            }

            $reference = 'WD-'.date('Ymd').'-'.strtoupper(Str::random(6));

            $payout = SellerPayout::create([
                'seller_id' => $seller->id,
                'payout_account_id' => $account->id,
                'reference_number' => $reference,
                'amount' => $amount,
                'fee_amount' => 0,
                'net_amount' => $amount,
                'status' => 'completed',
                'notes' => $validated['notes'] ?? null,
                'processed_at' => now(),
            ]);

            FinancialLedgerEntry::create([
                'account_owner_type' => 'seller',
                'account_owner_id' => $seller->id,
                'entry_type' => 'seller_payout',
                'direction' => 'debit',
                'amount' => $amount,
                'currency' => 'IDR',
                'idempotency_key' => "LEDGER-{$reference}",
            ]);

            return $this->successResponse(
                $payout->load('payoutAccount'),
                'Penarikan keuntungan berhasil diproses',
                201
            );
        });
    }

    private function computeSellerFinancials(Seller $seller): array
    {
        $orders = SellerOrder::where('store_id', $seller->store->id)
            ->whereIn('seller_status', self::PAID_STATUSES)
            ->latest()
            ->get();

        $grossRevenue = (int) $orders->sum(
            fn (SellerOrder $o) => max(0, $o->subtotal_amount - $o->discount_amount)
        );
        $platformCommission = (int) round($grossRevenue * self::COMMISSION_RATE);
        $netProfit = max(0, $grossRevenue - $platformCommission);

        $settledGross = (int) $orders
            ->filter(fn (SellerOrder $o) => in_array($o->seller_status, self::SETTLED_STATUSES, true))
            ->sum(fn (SellerOrder $o) => max(0, $o->subtotal_amount - $o->discount_amount));
        $settledCommission = (int) round($settledGross * self::COMMISSION_RATE);
        $settledNet = max(0, $settledGross - $settledCommission);

        $pendingBalance = max(0, $netProfit - $settledNet);

        $totalWithdrawn = (int) $seller->payouts()
            ->whereIn('status', ['pending', 'completed'])
            ->sum('amount');

        $availableBalance = max(0, $settledNet - $totalWithdrawn);

        return [
            'orders' => $orders,
            'gross_revenue' => $grossRevenue,
            'platform_commission' => $platformCommission,
            'net_profit' => $netProfit,
            'settled_net' => $settledNet,
            'pending_balance' => $pendingBalance,
            'total_withdrawn' => $totalWithdrawn,
            'available_balance' => $availableBalance,
        ];
    }
}
