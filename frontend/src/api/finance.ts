import { apiClient } from './client';
import { ApiResponse, ReturnRequestItem } from '../types';

export interface FinanceOverviewResponse {
  summary: {
    total_payment_received: number;
    gross_merchant_sales: number;
    commission_from_sales: number;
    service_fees_collected: number;
    total_platform_revenue: number;
    total_seller_payouts: number;
    total_refunded: number;
    pending_refund_amount: number;
    pending_returns_count: number;
    net_platform_cash: number;
    ledger_entries_count: number;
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
  amount: number;
  fee_amount: number;
  net_amount: number;
  status: string;
  notes?: string | null;
  account_summary: string;
  processed_at?: string | null;
  created_at?: string;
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

  getReturns: async (params?: { status?: string; q?: string }) => {
    const res = await apiClient.get<ApiResponse<ReturnRequestItem[]>>('/finance/returns', { params });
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
};
