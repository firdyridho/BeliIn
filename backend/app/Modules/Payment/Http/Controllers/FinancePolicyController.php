<?php

namespace App\Modules\Payment\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Auth\Models\UserNotification;
use App\Modules\Catalog\Models\Category;
use App\Modules\Payment\Models\CommissionRule;
use App\Modules\Payment\Services\CommissionService;
use App\Modules\Payment\Services\FinancialPolicyService;
use App\Modules\Seller\Models\Store;
use App\Modules\Shipping\Models\AnterinTariffProposal;
use App\Modules\Shipping\Models\AnterinTariffRule;
use App\Modules\Shipping\Models\ShippingService;
use App\Modules\Shipping\Services\AnterInShippingProvider;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class FinancePolicyController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected FinancialPolicyService $policyService,
        protected CommissionService $commissionService
    ) {}

    public function showPolicies(): JsonResponse
    {
        $policy = $this->policyService->getActivePolicy();

        return $this->successResponse([
            'policy' => [
                'id' => $policy->id,
                'commission_mode' => $policy->commission_mode,
                'buyer_service_fee_type' => $policy->buyer_service_fee_type,
                'buyer_service_fee_value' => (int) $policy->buyer_service_fee_value,
                'buyer_service_fee_max' => $policy->buyer_service_fee_max !== null ? (int) $policy->buyer_service_fee_max : null,
                'seller_payout_fee_type' => $policy->seller_payout_fee_type,
                'seller_payout_fee_value' => (int) $policy->seller_payout_fee_value,
                'min_payout_amount' => (int) $policy->min_payout_amount,
                'payout_auto_approve' => (bool) $policy->payout_auto_approve,
                'reservation_ttl_minutes' => (int) $policy->reservation_ttl_minutes,
                'notes' => $policy->notes,
                'updated_at' => $policy->updated_at?->toISOString(),
            ],
            'global_commission_rate' => $this->commissionService->getActiveGlobalRateDecimal(),
        ], 'Financial policies retrieved');
    }

    public function updatePolicies(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'commission_mode' => ['sometimes', 'string', Rule::in(['global', 'custom'])],
            'buyer_service_fee_type' => ['sometimes', 'string', Rule::in(['flat', 'percent'])],
            'buyer_service_fee_value' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'buyer_service_fee_max' => ['nullable', 'integer', 'min:1', 'max:10000000'],
            'seller_payout_fee_type' => ['sometimes', 'string', Rule::in(['flat', 'percent'])],
            'seller_payout_fee_value' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'min_payout_amount' => ['sometimes', 'integer', 'min:1000', 'max:100000000'],
            'payout_auto_approve' => ['sometimes', 'boolean'],
            'reservation_ttl_minutes' => ['sometimes', 'integer', 'min:5', 'max:1440'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $current = $this->policyService->getActivePolicy();
        $effectiveBuyerType = $validated['buyer_service_fee_type'] ?? $current->buyer_service_fee_type;
        $effectiveBuyerVal = (int) ($validated['buyer_service_fee_value'] ?? $current->buyer_service_fee_value);
        $effectivePayoutType = $validated['seller_payout_fee_type'] ?? $current->seller_payout_fee_type;
        $effectivePayoutVal = (int) ($validated['seller_payout_fee_value'] ?? $current->seller_payout_fee_value);

        if ($effectiveBuyerType === 'percent' && $effectiveBuyerVal > 5000) {
            return $this->errorResponse('Persentase biaya layanan pembeli maksimal 50% (5000 bps).', 422);
        }

        if ($effectivePayoutType === 'percent' && $effectivePayoutVal > 5000) {
            return $this->errorResponse('Persentase biaya admin payout maksimal 50% (5000 bps).', 422);
        }

        $policy = $this->policyService->updatePolicy($validated, $request->user()->id);

        return $this->successResponse([
            'policy' => [
                'id' => $policy->id,
                'commission_mode' => $policy->commission_mode,
                'buyer_service_fee_type' => $policy->buyer_service_fee_type,
                'buyer_service_fee_value' => (int) $policy->buyer_service_fee_value,
                'buyer_service_fee_max' => $policy->buyer_service_fee_max !== null ? (int) $policy->buyer_service_fee_max : null,
                'seller_payout_fee_type' => $policy->seller_payout_fee_type,
                'seller_payout_fee_value' => (int) $policy->seller_payout_fee_value,
                'min_payout_amount' => (int) $policy->min_payout_amount,
                'payout_auto_approve' => (bool) $policy->payout_auto_approve,
                'reservation_ttl_minutes' => (int) $policy->reservation_ttl_minutes,
                'notes' => $policy->notes,
                'updated_at' => $policy->updated_at?->toISOString(),
            ],
        ], 'Kebijakan keuangan platform berhasil diperbarui');
    }

    public function commissionRules(Request $request): JsonResponse
    {
        $query = CommissionRule::with(['category:id,name', 'store:id,name'])
            ->orderByRaw("CASE scope_type WHEN 'global' THEN 1 WHEN 'category' THEN 2 ELSE 3 END")
            ->orderByDesc('priority')
            ->orderByDesc('id');

        if ($scope = $request->input('scope')) {
            if ($scope === 'custom') {
                $query->whereIn('scope_type', ['category', 'store']);
            } elseif (in_array($scope, ['global', 'category', 'store'], true)) {
                $query->where('scope_type', $scope);
            }
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where('name', 'like', "%{$search}%");
        }

        $rules = $query->get()->map(fn (CommissionRule $rule) => $this->serializeRule($rule));

        $categories = Category::orderBy('name')->get(['id', 'name']);
        $stores = Store::orderBy('name')->get(['id', 'name', 'seller_id']);
        $policy = $this->policyService->getActivePolicy();

        return $this->successResponse([
            'commission_mode' => $policy->commission_mode,
            'rules' => $rules,
            'options' => [
                'categories' => $categories,
                'stores' => $stores,
            ],
        ], 'Commission rules retrieved');
    }

    public function storeCommissionRule(Request $request): JsonResponse
    {
        $validated = $this->validateRulePayload($request);

        $rule = CommissionRule::create([
            ...$validated,
            'created_by' => $request->user()->id,
        ])->load(['category:id,name', 'store:id,name']);

        return $this->successResponse($this->serializeRule($rule), 'Aturan komisi berhasil dibuat', 201);
    }

    public function updateCommissionRule(Request $request, int $id): JsonResponse
    {
        $rule = CommissionRule::findOrFail($id);
        $validated = $this->validateRulePayload($request);

        $rule->update($validated);

        return $this->successResponse(
            $this->serializeRule($rule->fresh(['category:id,name', 'store:id,name'])),
            'Aturan komisi berhasil diperbarui'
        );
    }

    public function toggleCommissionRule(int $id): JsonResponse
    {
        $rule = CommissionRule::findOrFail($id);
        $newStatus = $rule->status === 'active' ? 'inactive' : 'active';
        $rule->update(['status' => $newStatus]);

        return $this->successResponse(
            $this->serializeRule($rule->fresh(['category:id,name', 'store:id,name'])),
            'Status aturan komisi diperbarui'
        );
    }

    public function destroyCommissionRule(int $id): JsonResponse
    {
        $rule = CommissionRule::findOrFail($id);
        $rule->delete();

        return $this->successResponse(null, 'Aturan komisi berhasil dihapus');
    }

    private function validateRulePayload(Request $request): array
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'scope_type' => ['required', 'string', Rule::in(['global', 'category', 'store'])],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'store_id' => ['nullable', 'integer', 'exists:stores,id'],
            'rate_basis_points' => ['required', 'integer', 'min:0', 'max:5000'],
            'fixed_amount' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'priority' => ['nullable', 'integer', 'min:-100', 'max:1000'],
            'effective_from' => ['nullable', 'date'],
            'effective_until' => ['nullable', 'date', 'after_or_equal:effective_from'],
            'status' => ['nullable', 'string', Rule::in(['active', 'inactive'])],
        ]);

        if ($validated['scope_type'] === 'category' && empty($validated['category_id'])) {
            abort(response()->json([
                'success' => false,
                'message' => 'Pilih kategori untuk aturan komisi khusus kategori.',
                'error' => ['code' => 'VALIDATION_ERROR'],
            ], 422));
        }

        if ($validated['scope_type'] === 'store' && empty($validated['store_id'])) {
            abort(response()->json([
                'success' => false,
                'message' => 'Pilih toko untuk aturan komisi khusus toko.',
                'error' => ['code' => 'VALIDATION_ERROR'],
            ], 422));
        }

        $effectiveFrom = ! empty($validated['effective_from'])
            ? (preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $validated['effective_from'])
                ? Carbon::parse($validated['effective_from'])->startOfDay()
                : Carbon::parse($validated['effective_from']))
            : null;

        $effectiveUntil = ! empty($validated['effective_until'])
            ? (preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $validated['effective_until'])
                ? Carbon::parse($validated['effective_until'])->endOfDay()
                : Carbon::parse($validated['effective_until']))
            : null;

        return [
            'name' => trim($validated['name']),
            'scope_type' => $validated['scope_type'],
            'category_id' => $validated['scope_type'] === 'category' ? (int) $validated['category_id'] : null,
            'store_id' => $validated['scope_type'] === 'store' ? (int) $validated['store_id'] : null,
            'rate_basis_points' => (int) $validated['rate_basis_points'],
            'fixed_amount' => (int) ($validated['fixed_amount'] ?? 0),
            'priority' => (int) ($validated['priority'] ?? 0),
            'effective_from' => $effectiveFrom,
            'effective_until' => $effectiveUntil,
            'status' => $validated['status'] ?? 'active',
        ];
    }

    private function serializeRule(CommissionRule $rule): array
    {
        return [
            'id' => $rule->id,
            'name' => $rule->name,
            'scope_type' => $rule->scope_type,
            'category_id' => $rule->category_id,
            'category_name' => $rule->category?->name,
            'store_id' => $rule->store_id,
            'store_name' => $rule->store?->name,
            'rate_basis_points' => (int) $rule->rate_basis_points,
            'rate_percent' => round($rule->rate_basis_points / 100, 2),
            'fixed_amount' => (int) $rule->fixed_amount,
            'priority' => (int) $rule->priority,
            'effective_from' => $rule->effective_from?->toISOString(),
            'effective_until' => $rule->effective_until?->toISOString(),
            'status' => $rule->status,
            'created_at' => $rule->created_at?->toISOString(),
        ];
    }

    public function anterinTariffs(): JsonResponse
    {
        $dbRules = AnterinTariffRule::with('updater:id,name')->get()->keyBy('service_code');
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
                'updated_by_name' => $rule?->updater?->name,
                'updated_at' => $rule?->updated_at?->toISOString(),
            ];
        })->values();

        $proposals = AnterinTariffProposal::with(['proposer:id,name', 'reviewer:id,name'])
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->latest()
            ->limit(30)
            ->get()
            ->map(fn (AnterinTariffProposal $p) => $this->serializeTariffProposal($p));

        return $this->successResponse([
            'rules' => $rules,
            'proposals' => $proposals,
        ], 'Daftar tarif dan usulan AnterIn Express untuk persetujuan Finance');
    }

    public function approveAnterinTariff(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'review_note' => ['nullable', 'string', 'max:500'],
        ]);

        $proposal = AnterinTariffProposal::findOrFail($id);
        if ($proposal->status !== 'pending') {
            return $this->errorResponse('Usulan tarif ini sudah diproses sebelumnya.', 422);
        }

        $updated = DB::transaction(function () use ($request, $validated, $proposal) {
            $default = AnterInShippingProvider::DEFAULT_TARIFFS[$proposal->service_code];

            AnterinTariffRule::updateOrCreate(
                ['service_code' => $proposal->service_code],
                [
                    'service_name' => $default['service_name'],
                    'base_fee' => $proposal->base_fee,
                    'per_km_rate' => $proposal->per_km_rate,
                    'per_kg_rate' => $proposal->per_kg_rate,
                    'min_fee' => $proposal->min_fee,
                    'estimated_min_days' => $proposal->estimated_min_days ?? $default['estimated_min_days'],
                    'estimated_max_days' => $proposal->estimated_max_days ?? $default['estimated_max_days'],
                    'is_active' => true,
                    'updated_by' => $request->user()->id,
                ]
            );

            ShippingService::where('service_code', $proposal->service_code)
                ->whereHas('provider', fn ($q) => $q->where('code', 'anterin'))
                ->update([
                    'estimated_min_days' => $proposal->estimated_min_days ?? $default['estimated_min_days'],
                    'estimated_max_days' => $proposal->estimated_max_days ?? $default['estimated_max_days'],
                ]);

            $proposal->update([
                'status' => 'approved',
                'reviewed_by' => $request->user()->id,
                'review_note' => $validated['review_note'] ?? 'Disetujui oleh Finance',
                'reviewed_at' => now(),
            ]);

            if ($proposal->proposed_by) {
                UserNotification::notify(
                    $proposal->proposed_by,
                    'Usulan Tarif AnterIn Disetujui Finance',
                    'Usulan tarif '.strtoupper($proposal->service_code).' telah disetujui dan langsung berlaku di seluruh simulasi & checkout.',
                    '/logistics',
                    'finance_policy'
                );
            }

            return $proposal->fresh(['proposer:id,name', 'reviewer:id,name']);
        });

        return $this->successResponse(
            $this->serializeTariffProposal($updated),
            'Usulan tarif AnterIn Express disetujui dan langsung diterapkan.'
        );
    }

    public function rejectAnterinTariff(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'review_note' => ['required', 'string', 'max:500'],
        ]);

        $proposal = AnterinTariffProposal::findOrFail($id);
        if ($proposal->status !== 'pending') {
            return $this->errorResponse('Usulan tarif ini sudah diproses sebelumnya.', 422);
        }

        $proposal->update([
            'status' => 'rejected',
            'reviewed_by' => $request->user()->id,
            'review_note' => trim($validated['review_note']),
            'reviewed_at' => now(),
        ]);

        if ($proposal->proposed_by) {
            UserNotification::notify(
                $proposal->proposed_by,
                'Usulan Tarif AnterIn Ditolak Finance',
                'Usulan tarif '.strtoupper($proposal->service_code).' ditolak. Catatan Finance: '.trim($validated['review_note']),
                '/logistics',
                'finance_policy'
            );
        }

        return $this->successResponse(
            $this->serializeTariffProposal($proposal->fresh(['proposer:id,name', 'reviewer:id,name'])),
            'Usulan tarif AnterIn Express ditolak.'
        );
    }

    private function serializeTariffProposal(AnterinTariffProposal $proposal): array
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
