<?php

namespace App\Modules\Payment\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Category;
use App\Modules\Payment\Models\CommissionRule;
use App\Modules\Payment\Services\CommissionService;
use App\Modules\Payment\Services\FinancialPolicyService;
use App\Modules\Seller\Models\Store;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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
}
