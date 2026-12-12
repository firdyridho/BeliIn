# Finance Governance, Commission Rules, Reconciliation & Reports Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement dynamic platform financial policies, Global vs Custom (`store > category > global`) commission rules with immutable transaction snapshots, seller payout approval/fee workflows, period reconciliation with append-only `financial_adjustments`, filterable CSV/print financial reports, and a zero-popup page-based Finance workspace in React.

**Architecture:** Extend the existing `app/Modules/Payment/` module with `FinancialPolicyService`, `CommissionService`, `ReconciliationService`, and dedicated Finance controllers (`FinancePolicyController`, `FinanceReconciliationReportController`), wired into `CheckoutService`, `SellerFinanceController`, `FinanceDashboardController`, and `AdminDashboardController`. On the frontend, split `FinanceDashboardPage` into dedicated routed sub-pages under `/finance/*` (`FinanceLayout` + sub-pages) with zero modals, and synchronize `CheckoutPage` and `SellerFinanceSection` with live policy APIs.

**Tech Stack:** PHP 8.4, Laravel 11/12, Laravel Sanctum, MySQL 8 / SQLite `:memory:` (PHPUnit), React 18, TypeScript, React Router v6, Tailwind CSS, Lucide Icons, Vite.

**Spec:** [docs/superpowers/specs/2026-12-12-finance-governance-design.md](../specs/2026-12-12-finance-governance-design.md)

## Global Constraints

- Strict REST API `/api/v1` with standard JSON envelope (`success`, `message`, `data`, `meta`, `error`) via `ApiResponse` trait; Finance endpoints strictly protected by `['auth:sanctum', 'role:finance,admin']`.
- All currency amounts stored and calculated as integer IDR (`unsignedBigInteger` / `BIGINT`); percentage rates stored as integer basis points (`rate_basis_points`, e.g. `500` = `5.00%`).
- Backward compatibility defaults when tables are empty: `commission_mode = 'global'`, `rate_basis_points = 500` (5%), `buyer_service_fee_type = 'flat'`, `buyer_service_fee_value = 1000`, `seller_payout_fee_type = 'flat'`, `seller_payout_fee_value = 0`, `min_payout_amount = 10000`, `payout_auto_approve = true`, `reservation_ttl_minutes = 15`.
- Legacy orders without `commission_amount` / `commission_snapshots` fall back to `5%` so existing historical data and tests stay accurate.
- Append-only `financial_ledger_entries`: corrections never mutate/delete existing rows; adjustments create new `financial_adjustments` + `financial_ledger_entries` (`entry_type = 'adjustment'`) with unique `idempotency_key`.
- Zero pop-up modals in Finance UI: commission rule create/edit, return resolution, payout approval/rejection, and ledger adjustment creation all use dedicated full sub-pages/inline panels under `/finance/*`.

## Review Focus

1. **Legacy orders mixed with new snapshot orders:** `SellerFinanceController` and `FinanceDashboardController` must aggregate stored `commission_amount` for new orders while falling back to `5%` only for legacy orders where `commission_amount IS NULL`, without double-counting or mutating old orders when rules change.
2. **Refunded payments in reconciliation:** A payment that succeeded (`paid_at IS NOT NULL`) and later transitioned to `payments.status = 'refunded'` must still count in `expected_payments_total` for the period so refunds are not subtracted twice (`expected_payments_total - refunds_total`).
3. **Seller payout fee vs cash outflow:** When `seller_payout_fee > 0`, seller withdrawable balance must decrease by gross `amount` while platform ledger cash outflow (`seller_payout` debit) records `net_amount = amount - fee_amount`.
4. **Percent service fee rounding & cap:** `buyer_service_fee_type = 'percent'` with `buyer_service_fee_max` must clamp cleanly (and ignore null/0 max only when null, allowing explicit `0` only if validated `>= 1` or nullable) and produce identical values in `CheckoutService` and `CheckoutPage.tsx`.
5. **Seller adjustment floor & concurrency:** Creating a `seller` debit adjustment or approving/rejecting a pending payout must run inside `DB::transaction` with row locking and prevent double ledger entries or negative available withdrawal balance.

---

### Task 0: Environment Setup & Baseline Verification

**Files:**
- Verify: `backend/composer.json`, `frontend/package.json`, `backend/phpunit.xml`

- [ ] **Step 1: Install backend Composer dependencies and run baseline PHPUnit suite**

Run: `cd backend && composer install --no-interaction && php artisan test`
Expected: `vendor/autoload.php` installed and all existing feature/unit tests PASS.

- [ ] **Step 2: Install frontend npm dependencies and run baseline build**

Run: `cd frontend && npm install && npm run build`
Expected: `tsc && vite build` exits with code 0.

---

### Task 1: Database Schema & Eloquent Models for Finance Governance

**Files:**
- Create:
  - `backend/database/migrations/2026_12_12_000001_create_finance_governance_tables.php`
  - `backend/database/migrations/2026_12_12_000002_add_commission_snapshot_columns_to_orders_tables.php`
  - `backend/app/Modules/Payment/Models/FinancialPolicy.php`
  - `backend/app/Modules/Payment/Models/CommissionRule.php`
  - `backend/app/Modules/Payment/Models/CommissionSnapshot.php`
  - `backend/app/Modules/Payment/Models/Reconciliation.php`
  - `backend/app/Modules/Payment/Models/FinancialAdjustment.php`
- Modify:
  - `backend/app/Modules/Order/Models/OrderItem.php`
  - `backend/app/Modules/Order/Models/SellerOrder.php`
  - `backend/database/seeders/DatabaseSeeder.php`
- Test: `backend/tests/Unit/FinanceGovernanceModelsTest.php`

**Interfaces:**
- Produces:
  - `FinancialPolicy` (`commission_mode`, `buyer_service_fee_type`, `buyer_service_fee_value`, `buyer_service_fee_max`, `seller_payout_fee_type`, `seller_payout_fee_value`, `min_payout_amount`, `payout_auto_approve`, `reservation_ttl_minutes`, `updated_by`, `notes`)
  - `CommissionRule` (`name`, `scope_type`, `category_id`, `store_id`, `rate_basis_points`, `fixed_amount`, `priority`, `effective_from`, `effective_until`, `status`, `created_by`)
  - `CommissionSnapshot` (`order_item_id`, `seller_order_id`, `store_id`, `commission_rule_id`, `scope_type`, `rate_basis_points`, `fixed_amount`, `commission_amount`, `snapshot_json`, `created_at`)
  - `Reconciliation` (`reference_number`, `period_start`, `period_end`, `expected_payments_total`, `ledger_credits_total`, `seller_payouts_total`, `refunds_total`, `net_expected_cash`, `net_ledger_cash`, `discrepancy_amount`, `status`, `notes`, `created_by`, `resolved_by`, `resolved_at`)
  - `FinancialAdjustment` (`reconciliation_id`, `ledger_entry_id`, `account_owner_type`, `account_owner_id`, `adjustment_type`, `direction`, `amount`, `reason`, `created_by`, `created_at`)
  - Nullable snapshot columns `order_items.commission_rate_snapshot`, `order_items.commission_amount_snapshot`, `seller_orders.commission_amount`

- [ ] **Step 1: Write failing model & schema test `backend/tests/Unit/FinanceGovernanceModelsTest.php`**

Assert that `FinancialPolicy`, `CommissionRule`, `CommissionSnapshot`, `Reconciliation`, `FinancialAdjustment`, `OrderItem` (`commission_rate_snapshot`, `commission_amount_snapshot`), and `SellerOrder` (`commission_amount`) can be persisted and cast to expected integer/boolean/array/datetime types.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && php artisan test --filter=FinanceGovernanceModelsTest`
Expected: FAIL because tables and model classes do not exist yet.

- [ ] **Step 3: Create migrations, models, casts, and default seeder entries**

- Create `2026_12_12_000001_create_finance_governance_tables.php` and `2026_12_12_000002_add_commission_snapshot_columns_to_orders_tables.php` with proper foreign keys (`nullOnDelete` where appropriate, never cascade-delete financial history) and indexes (`commission_rules(scope_type, status)`, `reconciliations(period_start, period_end)`, `financial_adjustments(account_owner_type, account_owner_id)`).
- Create the 5 model classes in `app/Modules/Payment/Models/` with integer/boolean/datetime/array casts.
- Update `OrderItem` and `SellerOrder` `$fillable` and `casts()` for `commission_rate_snapshot`, `commission_amount_snapshot`, and `commission_amount`.
- Update `DatabaseSeeder` to seed initial `FinancialPolicy` (default values) and default active Global `CommissionRule` (500 bps / 5%) idempotently via `firstOrCreate`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && php artisan test --filter=FinanceGovernanceModelsTest`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/database/migrations/ backend/app/Modules/Payment/Models/ backend/app/Modules/Order/Models/ backend/database/seeders/DatabaseSeeder.php backend/tests/Unit/FinanceGovernanceModelsTest.php
git commit -m "feat(finance): add governance migrations, models, and commission snapshot columns"
```

---

### Task 2: `FinancialPolicyService` & `CommissionService` (TDD)

**Files:**
- Create:
  - `backend/app/Modules/Payment/Services/FinancialPolicyService.php`
  - `backend/app/Modules/Payment/Services/CommissionService.php`
- Test: `backend/tests/Unit/FinancialPolicyAndCommissionServiceTest.php`

**Interfaces:**
- Consumes: `FinancialPolicy`, `CommissionRule`, `SellerOrder`
- Produces:
  - `FinancialPolicyService::getActivePolicy(): FinancialPolicy` (returns latest row or unsaved default instance)
  - `FinancialPolicyService::updatePolicy(array $data, int $actorId): FinancialPolicy`
  - `FinancialPolicyService::calculateBuyerServiceFee(int $subtotalAfterDiscount, ?FinancialPolicy $policy = null): int`
  - `FinancialPolicyService::calculateSellerPayoutFee(int $grossPayoutAmount, ?FinancialPolicy $policy = null): int`
  - `CommissionService::resolveRuleForProduct(int $storeId, ?int $categoryId, ?Carbon $at = null): array` (returns `['rule_id' => ?int, 'name' => string, 'scope_type' => string, 'rate_basis_points' => int, 'fixed_amount' => int]`)
  - `CommissionService::computeItemCommission(int $lineTotal, int $quantity, array $rule): int`
  - `CommissionService::computeSellerOrderCommission(SellerOrder $sellerOrder): int` (returns stored `$sellerOrder->commission_amount` if not null, else legacy 5% fallback `(int) round(max(0, $sellerOrder->subtotal_amount - $sellerOrder->discount_amount) * 0.05)`)

- [ ] **Step 1: Write failing unit tests in `backend/tests/Unit/FinancialPolicyAndCommissionServiceTest.php`**

Test cases:
- Default policy fallback when `financial_policies` table is empty (`commission_mode = 'global'`, `buyer_service_fee_value = 1000`, `min_payout_amount = 10000`, `payout_auto_approve = true`, `reservation_ttl_minutes = 15`).
- `calculateBuyerServiceFee` for `flat` and `percent` with `buyer_service_fee_max` cap.
- `calculateSellerPayoutFee` for `flat` and `percent` clamped so fee never exceeds gross payout.
- `resolveRuleForProduct`: when `commission_mode === 'global'`, ignores active `category`/`store` rules and uses active `global` rule (or 500 bps fallback).
- `resolveRuleForProduct`: when `commission_mode === 'custom'`, resolves `store > category > global` and respects `effective_from`, `effective_until`, `status = 'active'`, and `priority`.
- `computeSellerOrderCommission`: returns `0` if snapshot `commission_amount === 0`, returns stored snapshot `12345` when set, and falls back to 5% when `commission_amount === null`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && php artisan test --filter=FinancialPolicyAndCommissionServiceTest`
Expected: FAIL because service classes do not exist.

- [ ] **Step 3: Implement `FinancialPolicyService` and `CommissionService`**

Implement exact resolution, calculation, clamping, and snapshot fallback methods cleanly with no duplicated rule matching logic.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && php artisan test --filter=FinancialPolicyAndCommissionServiceTest`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/Modules/Payment/Services/FinancialPolicyService.php backend/app/Modules/Payment/Services/CommissionService.php backend/tests/Unit/FinancialPolicyAndCommissionServiceTest.php
git commit -m "feat(finance): implement FinancialPolicyService and CommissionService"
```

---

### Task 3: Integrate Policies & Commission Snapshots into Checkout, Seller Finance, & Overview

**Files:**
- Modify:
  - `backend/app/Modules/Order/Services/CheckoutService.php`
  - `backend/app/Modules/Order/Http/Controllers/CheckoutController.php`
  - `backend/app/Modules/Seller/Http/Controllers/SellerFinanceController.php`
  - `backend/app/Modules/Payment/Http/Controllers/FinanceDashboardController.php`
  - `backend/app/Modules/Admin/Http/Controllers/AdminDashboardController.php`
  - `backend/routes/api.php`
- Test: `backend/tests/Feature/CheckoutAndSellerPolicyIntegrationTest.php`

**Interfaces:**
- Consumes: `FinancialPolicyService`, `CommissionService`, `FinancialAdjustment`, `CommissionSnapshot`
- Produces:
  - `GET /api/v1/checkout/fee-policy` returning `{ commission_mode, buyer_service_fee_type, buyer_service_fee_value, buyer_service_fee_max }`
  - `CheckoutService::checkout()` using dynamic `buyer_service_fee`, `reservation_ttl_minutes`, and creating `OrderItem` snapshots + `CommissionSnapshot` + `SellerOrder.commission_amount`
  - `SellerFinanceController::summary()` returning `policy` (`min_payout_amount`, `seller_payout_fee_type`, `seller_payout_fee_value`, `payout_auto_approve`), actual `platform_commission`, effective average `commission_rate`, and seller `financial_adjustments` reflected in `available_balance` and `recent_transactions`
  - `SellerFinanceController::requestPayout()` enforcing `min_payout_amount`, deducting `fee_amount` (`net_amount = amount - fee_amount`), and branching on `payout_auto_approve` (`completed` + ledger `net_amount` vs `pending`)

- [ ] **Step 1: Write failing feature tests in `backend/tests/Feature/CheckoutAndSellerPolicyIntegrationTest.php`**

Test cases:
- `GET /api/v1/checkout/fee-policy` returns default policy when unseeded and updated policy after change.
- Percent buyer service fee with `buyer_service_fee_max` cap is applied accurately in `POST /api/v1/checkout`.
- Changing `commission_mode` to `custom` with category rule (3%) and store rule (2%) snapshots exact `commission_amount` at checkout, and updating the rule afterwards does NOT mutate existing order/seller_order commission.
- Seller payout with `seller_payout_fee_type = 'flat'`, `seller_payout_fee_value = 2500`, `min_payout_amount = 50000` rejects `< 50000`, deducts `2500` fee, records `net_amount` in `financial_ledger_entries`, and when `payout_auto_approve = false` creates `pending` payout without writing ledger until approved.
- Seller-scoped `financial_adjustments` (`credit` and `debit`) adjust `available_balance` and appear in `recent_transactions`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && php artisan test --filter=CheckoutAndSellerPolicyIntegrationTest`
Expected: FAIL because endpoints and integrations are not updated yet.

- [ ] **Step 3: Update `CheckoutService`, `CheckoutController`, `SellerFinanceController`, `FinanceDashboardController`, `AdminDashboardController`, and `routes/api.php`**

- `CheckoutService`: inject `FinancialPolicyService` and `CommissionService` (use `app(...)` default fallback in constructor or DI so container resolves cleanly), compute `service_fee_amount` after voucher discount, use `$policy->reservation_ttl_minutes`, resolve commission rule per item, save `commission_rate_snapshot` & `commission_amount_snapshot` on `OrderItem`, sum per-store commission into `SellerOrder.commission_amount`, and insert `CommissionSnapshot`.
- `SellerFinanceController`:
  - Replace hardcoded `COMMISSION_RATE = 0.05` and hardcoded `10000` min payout with `CommissionService` and `FinancialPolicyService`.
  - Compute `sellerAdjustmentNet` from `FinancialAdjustment::where('account_owner_type', 'seller')->where('account_owner_id', $seller->id)->get()` (`+amount` for `credit`, `-amount` for `debit`), include in `available_balance = max(0, $settledNet + $sellerAdjustmentNet - $totalWithdrawn)`, and map into `recent_transactions` (`type: 'adjustment'`).
  - Handle `payout_auto_approve = false` cleanly (status `'pending'`, `processed_at => null`, skip ledger until approved).
- `FinanceDashboardController::overview()` and `AdminDashboardController::overview()`: sum actual commission via `CommissionService::computeSellerOrderCommission()` and payout cash out using `net_amount`.

- [ ] **Step 4: Run new integration test AND existing regression tests**

Run: `cd backend && php artisan test --filter="CheckoutAndSellerPolicyIntegrationTest|CheckoutTest|SellerFinanceTest|ReviewsReturnsFinanceTest"`
Expected: ALL PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/Modules/Order/ backend/app/Modules/Seller/ backend/app/Modules/Payment/Http/Controllers/FinanceDashboardController.php backend/app/Modules/Admin/Http/Controllers/AdminDashboardController.php backend/routes/api.php backend/tests/Feature/CheckoutAndSellerPolicyIntegrationTest.php
git commit -m "feat(finance): integrate dynamic policies and commission snapshots across checkout and seller finance"
```

---

### Task 4: Finance Governance APIs (Policies, Commissions, Payout Review, Reconciliation, Adjustments, Reports & CSV)

**Files:**
- Create:
  - `backend/app/Modules/Payment/Services/ReconciliationService.php`
  - `backend/app/Modules/Payment/Http/Controllers/FinancePolicyController.php`
  - `backend/app/Modules/Payment/Http/Controllers/FinanceReconciliationReportController.php`
- Modify:
  - `backend/app/Modules/Payment/Http/Controllers/FinanceDashboardController.php`
  - `backend/routes/api.php`
- Test: `backend/tests/Feature/FinanceGovernanceApiTest.php`

**Interfaces:**
- Consumes: `FinancialPolicyService`, `CommissionService`, `FinancialPolicy`, `CommissionRule`, `Reconciliation`, `FinancialAdjustment`, `SellerPayout`, `FinancialLedgerEntry`, `Order`, `SellerOrder`, `Payment`, `ReturnRequest`, `Category`, `Store`
- Produces under `/api/v1/finance` (`auth:sanctum`, `role:finance,admin`):
  - `GET /policies`, `PUT /policies`
  - `GET /commission-rules`, `POST /commission-rules`, `PUT /commission-rules/{id}`, `PATCH /commission-rules/{id}/toggle`, `DELETE /commission-rules/{id}`
  - `GET /payouts/{id}`, `POST /payouts/{id}/approve`, `POST /payouts/{id}/reject`
  - `GET /reconciliations`, `POST /reconciliations/preview`, `POST /reconciliations`, `GET /reconciliations/{id}`
  - `GET /adjustments`, `POST /adjustments`
  - `GET /reports`, `GET /reports/export`

- [ ] **Step 1: Write failing feature tests in `backend/tests/Feature/FinanceGovernanceApiTest.php`**

Test cases:
- RBAC enforcement: buyer and seller receive `403` on all new `/finance/*` endpoints; `finance` and `admin` succeed.
- `GET/PUT /finance/policies` updates `commission_mode`, `buyer_service_fee_*`, `seller_payout_fee_*`, `min_payout_amount`, `payout_auto_approve`, `reservation_ttl_minutes`.
- `POST/PUT/PATCH/DELETE /finance/commission-rules` validates `scope_type` (`global` requires null category/store; `category` requires `category_id`; `store` requires `store_id`), toggles active/inactive, prevents deleting the last active global rule if needed or cleanly falls back.
- `GET /finance/payouts/{id}`, `POST /finance/payouts/{id}/approve` (transitions `pending -> completed`, writes `seller_payout` ledger entry of `net_amount` idempotently, notifies seller), `POST /finance/payouts/{id}/reject` (transitions `pending -> rejected`, restores seller available balance, notifies seller).
- `POST /finance/reconciliations/preview` and `POST /finance/reconciliations`: computes exact `expected_payments_total` (including paid-then-refunded orders by `paid_at`), `seller_payouts_total`, `refunds_total`, `net_expected_cash`, `net_ledger_cash`, and `discrepancy_amount`.
- `POST /finance/adjustments`: creates `FinancialAdjustment` + append-only `FinancialLedgerEntry` (`entry_type = 'adjustment'`, unique `idempotency_key`); if `account_owner_type = 'seller'` & `direction = 'debit'`, guards against invalid seller ID.
- `GET /finance/reports` & `GET /finance/reports/export`: filters by `date_from`, `date_to`, `store_id`, `category_id`, and returns `text/csv` attachment with UTF-8 BOM and expected columns.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && php artisan test --filter=FinanceGovernanceApiTest`
Expected: FAIL because controllers and routes do not exist.

- [ ] **Step 3: Implement `ReconciliationService`, `FinancePolicyController`, `FinanceReconciliationReportController`, `FinanceDashboardController` payout detail/approve/reject + adjustment ledger support, and register routes in `routes/api.php`**

- Ensure `ReconciliationService::previewPeriod(Carbon $start, Carbon $end)` uses inclusive `startOfDay()` .. `endOfDay()` boundaries and matches the exact accounting formulas from Spec §5.2.
- Ensure `approvePayout` and `rejectPayout` lock the `SellerPayout` row inside `DB::transaction` and reject transitions from non-`pending` statuses (`422`).
- Ensure `reports` aggregates per-order/seller-order/store totals (gross sales, commission, service fee, net merchant revenue, refunds) and `export` streams valid CSV safely (escaping formula injection `=,+,-,@` if needed).

- [ ] **Step 4: Run `FinanceGovernanceApiTest` and full backend test suite**

Run: `cd backend && php artisan test`
Expected: ALL backend tests PASS with 0 failures.

- [ ] **Step 5: Commit**

```bash
git add backend/app/Modules/Payment/ backend/routes/api.php backend/tests/Feature/FinanceGovernanceApiTest.php
git commit -m "feat(finance): add policy, commission rule, payout review, reconciliation, adjustment, and report endpoints"
```

---

### Task 5: Frontend Types, API Clients, Checkout & Seller Portal Integration

**Files:**
- Modify:
  - `frontend/src/types/index.ts`
  - `frontend/src/api/finance.ts`
  - `frontend/src/api/cart.ts` (or checkout API module — verify exact file name during execution)
  - `frontend/src/pages/CheckoutPage.tsx`
  - `frontend/src/components/seller/SellerFinanceSection.tsx`

**Interfaces:**
- Consumes: `GET /api/v1/checkout/fee-policy`, `GET /api/v1/seller/finance/summary`, and all new `/api/v1/finance/*` endpoints.
- Produces: Strongly-typed `financeApi` methods (`getPolicies`, `updatePolicies`, `getCommissionRules`, `createCommissionRule`, `updateCommissionRule`, `toggleCommissionRule`, `deleteCommissionRule`, `getPayoutDetail`, `approvePayout`, `rejectPayout`, `getReconciliations`, `previewReconciliation`, `createReconciliation`, `getReconciliationDetail`, `getAdjustments`, `createAdjustment`, `getReports`, `downloadReportCsv`), synchronized `CheckoutPage` service fee calculation, and updated `SellerFinanceSection`.

- [ ] **Step 1: Add TypeScript types and API methods in `frontend/src/types/index.ts` and `frontend/src/api/finance.ts`**

- [ ] **Step 2: Update `CheckoutPage.tsx` to fetch `/checkout/fee-policy` and calculate `serviceFee` dynamically**

Support both `flat` and `percent` (basis points `/ 10000`, clamped to `buyer_service_fee_max` when present) on `Math.max(0, subtotal - discountAmount)`, with fallback `1000` while loading so UI never flickers NaN.

- [ ] **Step 3: Update `SellerFinanceSection.tsx` to show dynamic policy limits/fees, pending payouts, and adjustment transactions**

Display dynamic `min_payout_amount`, calculated `payout_fee` preview & net received amount, approval mode indicator (`Otomatis` vs `Menunggu Persetujuan Finance`), and `adjustment` entries in the transaction table.

- [ ] **Step 4: Run TypeScript & Vite build verification**

Run: `cd frontend && npm run build`
Expected: Exits 0 with zero TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/types/index.ts frontend/src/api/ frontend/src/pages/CheckoutPage.tsx frontend/src/components/seller/SellerFinanceSection.tsx
git commit -m "feat(frontend): sync checkout service fee, seller finance policies, and finance API client"
```

---

### Task 6: Zero-Popup Page-Based Finance Workspace UI

**Files:**
- Modify:
  - `frontend/src/components/finance/FinanceLayout.tsx`
  - `frontend/src/pages/FinanceDashboardPage.tsx`
  - `frontend/src/App.tsx`
- Create:
  - `frontend/src/components/finance/FinanceOverviewSection.tsx`
  - `frontend/src/components/finance/FinancePoliciesSection.tsx`
  - `frontend/src/components/finance/FinanceCommissionFormPage.tsx`
  - `frontend/src/components/finance/FinanceReturnsSection.tsx`
  - `frontend/src/components/finance/FinanceReturnDetailPage.tsx`
  - `frontend/src/components/finance/FinancePayoutsSection.tsx`
  - `frontend/src/components/finance/FinancePayoutDetailPage.tsx`
  - `frontend/src/components/finance/FinanceReconciliationSection.tsx`
  - `frontend/src/components/finance/FinanceAdjustmentFormPage.tsx`
  - `frontend/src/components/finance/FinanceReportsSection.tsx`

**Interfaces:**
- Consumes: `financeApi`, `useNavigate`, `useLocation`, `useParams`
- Produces: Full-page routed Finance workspace under `/finance/*` with zero pop-up modals:
  - `/finance` (`Ringkasan`)
  - `/finance/policies` (`Kebijakan & Komisi` — Policy Form + Live Fee Simulator + persistent **Global vs Dibedakan** segmented switcher)
  - `/finance/policies/commission/new` & `/finance/policies/commission/:id/edit` (full-page rule form)
  - `/finance/returns` & `/finance/returns/:id` (full-page return inspection & refund/reject form — replaces old `Modal`)
  - `/finance/payouts` & `/finance/payouts/:id` (full-page payout review & approve/reject form)
  - `/finance/reconciliation` & `/finance/reconciliation/adjustments/new` (reconciliation run preview/save, append-only ledger, and full-page adjustment form)
  - `/finance/reports` (filterable reports + CSV download + print/PDF layout)

**UI/UX Standards (`design-taste-frontend` `app-screens.md` + `ui-ux-pro-max` + `design-system`):**
- Flat surfaces with clean `1px` `border-slate-200` borders (no heavy drop shadows, no decorative gradients or glowing blobs, no icon-in-tinted-circle KPI fluff).
- Tabular figures (`tabular-nums`) and right-aligned numeric columns on all tables and KPIs.
- Honest empty/zero states (`Rp 0`, `-` for missing values).
- Mobile-responsive navigation via `FinanceLayout` sidebar + `WorkspaceMobileBottomNav`.
- Zero `Modal` usage anywhere inside `/finance/*`.

- [ ] **Step 1: Update `FinanceLayout.tsx` & `App.tsx` routing for real `/finance/*` sub-routes**

Map sidebar & mobile bottom nav items to real `<Route>` paths (`/finance`, `/finance/policies`, `/finance/returns`, `/finance/payouts`, `/finance/reconciliation`, `/finance/reports`) so browser back/forward and direct links work seamlessly.

- [ ] **Step 2: Build `FinanceOverviewSection`, `FinancePoliciesSection`, and `FinanceCommissionFormPage`**

Implement the persistent **Global (Default) vs Dibedakan** segmented control at the top of the Commission Rules card, calling `PUT /finance/policies` (`commission_mode`) and displaying clear status explanation + full-page navigation to create/edit rules.

- [ ] **Step 3: Build `FinanceReturnsSection`, `FinanceReturnDetailPage`, `FinancePayoutsSection`, and `FinancePayoutDetailPage`**

Replace the old modal in `FinanceDashboardPage.tsx` with `FinanceReturnDetailPage` (`/finance/returns/:id`), and add `FinancePayoutDetailPage` (`/finance/payouts/:id`) for approving/rejecting pending payouts inline on a full page.

- [ ] **Step 4: Build `FinanceReconciliationSection`, `FinanceAdjustmentFormPage`, and `FinanceReportsSection`**

Include reconciliation date-range preview -> discrepancy alert -> save reconciliation run, full-page adjustment creation (`/finance/reconciliation/adjustments/new`), ledger tab with `adjustment` filter, and reports view with `date_from`, `date_to`, `store_id`, `category_id` filters + CSV export + print stylesheet (`print:hidden` chrome).

- [ ] **Step 5: Verify zero `Modal` imports in `Finance*` files and run `npm run build`**

Run: `grep -rn "Modal" frontend/src/pages/FinanceDashboardPage.tsx frontend/src/components/finance/ || true` and `cd frontend && npm run build`
Expected: Zero `Modal` usages in Finance workspace; `tsc && vite build` exits 0.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/App.tsx frontend/src/components/finance/ frontend/src/pages/FinanceDashboardPage.tsx
git commit -m "feat(frontend): redesign finance workspace as zero-popup routed pages with policies, commissions, reconciliation, and reports"
```

---

### Task 7: API Contract Documentation & Full Verification

**Files:**
- Modify: `docs/API-CONTRACT.md`

- [ ] **Step 1: Update `docs/API-CONTRACT.md` Section 21 with all new Finance Governance & Checkout Fee Policy endpoints**

- [ ] **Step 2: Run full backend PHPUnit test suite**

Run: `cd backend && php artisan test`
Expected: ALL tests PASS (0 failures, 0 errors).

- [ ] **Step 3: Run frontend TypeScript check and production build**

Run: `cd frontend && npm run build`
Expected: Exits 0.

- [ ] **Step 4: Commit documentation update**

```bash
git add docs/API-CONTRACT.md
git commit -m "docs(api): document finance governance, commission, reconciliation, and report endpoints"
```
