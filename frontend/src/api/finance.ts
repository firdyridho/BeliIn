import { apiClient } from './client';
import { ApiResponse, ReturnRequestItem } from '../types';

export interface FinanceOverviewResponse {
  summary: {
    total_payment_received: number;
    gross_merchant_sales: number;
    commission_from_sales: number;
    service_fees_collected: number;
    payout_fees_collected?: number;
    total_platform_revenue: number;
    total_seller_payouts: number;
    pending_payouts_count?: number;
    total_refunded: number;
    pending_refund_amount: number;
    pending_returns_count: number;
    net_platform_cash: number;
    ledger_entries_count: number;
    commission_mode?: 'global' | 'custom';
    global_commission_rate?: number;
  };
  monthly_series: Array<{
    month: string;
    received: number;
    payouts: number;
    refunds: number;
  }>;
}

export interface FinanceLedgerItem {
  id: number;
  entry_type: string;
  direction: 'credit' | 'debit';
  account_owner_type: string;
  account_owner_id: number;
  amount: number;
  currency: string;
  idempotency_key: string;
  order_number?: string | null;
  seller_order_number?: string | null;
  store_name?: string | null;
  created_at?: string;
}

export interface FinancePayoutItem {
  id: number;
  reference_number: string;
  store_name: string;
  seller_name: string;
  seller_email?: string;
  amount: number;
  fee_amount: number;
  net_amount: number;
  status: string;
  notes?: string | null;
  account_type?: string;
  provider_name?: string;
  holder_name?: string;
  account_summary: string;
  processed_at?: string | null;
  created_at?: string;
}

export interface FinancialPolicyData {
  id?: number | null;
  commission_mode: 'global' | 'custom';
  buyer_service_fee_type: 'flat' | 'percent';
  buyer_service_fee_value: number;
  buyer_service_fee_max: number | null;
  seller_payout_fee_type: 'flat' | 'percent';
  seller_payout_fee_value: number;
  min_payout_amount: number;
  payout_auto_approve: boolean;
  reservation_ttl_minutes: number;
  notes?: string | null;
  updated_at?: string | null;
}

export interface CommissionRuleItem {
  id: number;
  name: string;
  scope_type: 'global' | 'category' | 'store';
  category_id: number | null;
  category_name?: string | null;
  store_id: number | null;
  store_name?: string | null;
  rate_basis_points: number;
  rate_percent: number;
  fixed_amount: number;
  priority: number;
  effective_from?: string | null;
  effective_until?: string | null;
  status: 'active' | 'inactive';
  created_at?: string;
}

export interface CommissionRulePayload {
  name: string;
  scope_type: 'global' | 'category' | 'store';
  category_id?: number | null;
  store_id?: number | null;
  rate_basis_points: number;
  fixed_amount?: number;
  priority?: number;
  effective_from?: string | null;
  effective_until?: string | null;
  status?: 'active' | 'inactive';
}

export interface ReconciliationPreviewData {
  period_start: string;
  period_end: string;
  expected_payments_total: number;
  ledger_credits_total: number;
  ledger_debits_total: number;
  seller_payouts_total: number;
  refunds_total: number;
  net_expected_cash: number;
  net_ledger_cash: number;
  discrepancy_amount: number;
  status: 'matched' | 'discrepancy' | 'resolved';
}

export interface ReconciliationRunItem extends ReconciliationPreviewData {
  id: number;
  reference_number: string;
  notes?: string | null;
  adjustments_count?: number;
  created_by_name?: string;
  resolved_by_name?: string | null;
  resolved_at?: string | null;
  created_at?: string;
  adjustments?: FinancialAdjustmentItem[];
}

export interface FinancialAdjustmentItem {
  id: number;
  reconciliation_id?: number | null;
  reconciliation_ref?: string | null;
  ledger_entry_id?: number | null;
  account_owner_type: 'platform' | 'seller';
  account_owner_id: number;
  adjustment_type: 'correction' | 'reversal' | 'manual_credit' | 'manual_debit';
  direction: 'credit' | 'debit';
  amount: number;
  reason: string;
  created_by_name?: string;
  created_at?: string;
}

export interface FinanceReportRow {
  id: number;
  seller_order_number: string;
  order_number: string;
  store_id: number;
  store_name: string;
  seller_status: string;
  gross_amount: number;
  discount_amount: number;
  shipping_amount: number;
  commission_amount: number;
  order_service_fee_amount: number;
  seller_net_amount: number;
  created_at?: string;
}

export interface FinanceReportResponse {
  filters: {
    date_from: string;
    date_to: string;
    store_id: number | null;
    category_id: number | null;
  };
  totals: {
    orders_count: number;
    gross_sales_total: number;
    commission_total: number;
    service_fee_total: number;
    platform_revenue_total: number;
    shipping_total: number;
    seller_net_total: number;
    refund_total: number;
    payout_total: number;
  };
  rows: FinanceReportRow[];
  options: {
    stores: Array<{ id: number; name: string }>;
    categories: Array<{ id: number; name: string }>;
  };
}

export interface FinanceAnterinTariffRule {
  service_code: string;
  service_name: string;
  base_fee: number;
  per_km_rate: number;
  per_kg_rate: number;
  min_fee: number;
  estimated_min_days: number;
  estimated_max_days: number;
  updated_by_name?: string | null;
  updated_at?: string | null;
}

export interface FinanceAnterinTariffProposal {
  id: number;
  service_code: string;
  service_name: string;
  base_fee: number;
  per_km_rate: number;
  per_kg_rate: number;
  min_fee: number;
  estimated_min_days?: number | null;
  estimated_max_days?: number | null;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | string;
  proposed_by_name?: string | null;
  reviewed_by_name?: string | null;
  review_note?: string | null;
  reviewed_at?: string | null;
  created_at?: string | null;
}

export const financeApi = {
  getOverview: async () => {
    const res = await apiClient.get<ApiResponse<FinanceOverviewResponse>>('/finance/overview');
    return res.data;
  },

  getLedger: async (params?: { entry_type?: string; direction?: string; q?: string }) => {
    const res = await apiClient.get<ApiResponse<FinanceLedgerItem[]>>('/finance/ledger', { params });
    return res.data;
  },

  getPayouts: async (params?: { status?: string }) => {
    const res = await apiClient.get<ApiResponse<FinancePayoutItem[]>>('/finance/payouts', { params });
    return res.data;
  },

  getPayoutDetail: async (id: number) => {
    const res = await apiClient.get<ApiResponse<FinancePayoutItem>>(`/finance/payouts/${id}`);
    return res.data;
  },

  approvePayout: async (id: number, notes?: string) => {
    const res = await apiClient.post<ApiResponse<{ id: number; status: string }>>(
      `/finance/payouts/${id}/approve`,
      { notes }
    );
    return res.data;
  },

  rejectPayout: async (id: number, notes: string) => {
    const res = await apiClient.post<ApiResponse<{ id: number; status: string }>>(
      `/finance/payouts/${id}/reject`,
      { notes }
    );
    return res.data;
  },

  getReturns: async (params?: { status?: string; q?: string }) => {
    const res = await apiClient.get<ApiResponse<ReturnRequestItem[]>>('/finance/returns', { params });
    return res.data;
  },

  getReturnDetail: async (id: number) => {
    const res = await apiClient.get<ApiResponse<ReturnRequestItem>>(`/finance/returns/${id}`);
    return res.data;
  },

  resolveReturn: async (
    id: number,
    payload: { action: 'refund' | 'reject'; finance_note?: string }
  ) => {
    const res = await apiClient.post<ApiResponse<{ id: number; status: string }>>(
      `/finance/returns/${id}/resolve`,
      payload
    );
    return res.data;
  },

  getPolicies: async () => {
    const res = await apiClient.get<
      ApiResponse<{ policy: FinancialPolicyData; global_commission_rate: number }>
    >('/finance/policies');
    return res.data;
  },

  updatePolicies: async (payload: Partial<FinancialPolicyData>) => {
    const res = await apiClient.put<ApiResponse<{ policy: FinancialPolicyData }>>(
      '/finance/policies',
      payload
    );
    return res.data;
  },

  getCommissionRules: async (params?: { scope?: string; status?: string; q?: string }) => {
    const res = await apiClient.get<
      ApiResponse<{
        commission_mode: 'global' | 'custom';
        rules: CommissionRuleItem[];
        options: {
          categories: Array<{ id: number; name: string }>;
          stores: Array<{ id: number; name: string; seller_id: number }>;
        };
      }>
    >('/finance/commission-rules', { params });
    return res.data;
  },

  createCommissionRule: async (payload: CommissionRulePayload) => {
    const res = await apiClient.post<ApiResponse<CommissionRuleItem>>(
      '/finance/commission-rules',
      payload
    );
    return res.data;
  },

  updateCommissionRule: async (id: number, payload: CommissionRulePayload) => {
    const res = await apiClient.put<ApiResponse<CommissionRuleItem>>(
      `/finance/commission-rules/${id}`,
      payload
    );
    return res.data;
  },

  toggleCommissionRule: async (id: number) => {
    const res = await apiClient.patch<ApiResponse<CommissionRuleItem>>(
      `/finance/commission-rules/${id}/toggle`
    );
    return res.data;
  },

  deleteCommissionRule: async (id: number) => {
    const res = await apiClient.delete<ApiResponse<null>>(`/finance/commission-rules/${id}`);
    return res.data;
  },

  getReconciliations: async () => {
    const res = await apiClient.get<
      ApiResponse<{
        runs: ReconciliationRunItem[];
        current_preview: ReconciliationPreviewData;
      }>
    >('/finance/reconciliations');
    return res.data;
  },

  previewReconciliation: async (payload: { period_start: string; period_end: string }) => {
    const res = await apiClient.post<ApiResponse<ReconciliationPreviewData>>(
      '/finance/reconciliations/preview',
      payload
    );
    return res.data;
  },

  createReconciliation: async (payload: {
    period_start: string;
    period_end: string;
    notes?: string;
    mark_resolved?: boolean;
  }) => {
    const res = await apiClient.post<ApiResponse<ReconciliationRunItem>>(
      '/finance/reconciliations',
      payload
    );
    return res.data;
  },

  getAdjustments: async () => {
    const res = await apiClient.get<
      ApiResponse<{
        adjustments: FinancialAdjustmentItem[];
        options: {
          sellers: Array<{ id: number; name: string; owner_name: string }>;
          reconciliations: Array<{ id: number; reference_number: string; status: string }>;
        };
      }>
    >('/finance/adjustments');
    return res.data;
  },

  createAdjustment: async (payload: {
    reconciliation_id?: number | null;
    ledger_entry_id?: number | null;
    account_owner_type: 'platform' | 'seller';
    account_owner_id?: number | null;
    adjustment_type: 'correction' | 'reversal' | 'manual_credit' | 'manual_debit';
    direction: 'credit' | 'debit';
    amount: number;
    reason: string;
    resolve_reconciliation?: boolean;
  }) => {
    const res = await apiClient.post<ApiResponse<FinancialAdjustmentItem>>(
      '/finance/adjustments',
      payload
    );
    return res.data;
  },

  getReports: async (params?: {
    date_from?: string;
    date_to?: string;
    store_id?: number | string;
    category_id?: number | string;
  }) => {
    const res = await apiClient.get<ApiResponse<FinanceReportResponse>>('/finance/reports', {
      params,
    });
    return res.data;
  },

  downloadReportCsv: async (params?: {
    date_from?: string;
    date_to?: string;
    store_id?: number | string;
    category_id?: number | string;
  }) => {
    const res = await apiClient.get('/finance/reports/export', {
      params,
      responseType: 'blob',
    });
    return res.data as Blob;
  },

  getAnterinTariffs: async () => {
    const res = await apiClient.get<
      ApiResponse<{ rules: FinanceAnterinTariffRule[]; proposals: FinanceAnterinTariffProposal[] }>
    >('/finance/anterin-tariffs');
    return res.data;
  },

  approveAnterinTariff: async (id: number, review_note?: string) => {
    const res = await apiClient.post<ApiResponse<FinanceAnterinTariffProposal>>(
      `/finance/anterin-tariffs/${id}/approve`,
      { review_note }
    );
    return res.data;
  },

  rejectAnterinTariff: async (id: number, review_note: string) => {
    const res = await apiClient.post<ApiResponse<FinanceAnterinTariffProposal>>(
      `/finance/anterin-tariffs/${id}/reject`,
      { review_note }
    );
    return res.data;
  },
};
