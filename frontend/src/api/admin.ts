import { apiClient } from './client';
import { ApiResponse, GlobalReturnPolicy } from '../types';

export interface AdminOverviewResponse {
  summary: {
    total_users: number;
    active_stores: number;
    pending_sellers: number;
    total_products: number;
    total_categories: number;
    total_orders: number;
    total_gmv: number;
    estimated_commission: number;
  };
  pending_applications: any[];
  recent_orders: any[];
}

export interface AdminRoleOption {
  id: number;
  name: string;
  slug: string;
  description?: string;
}

export interface AdminUserItem {
  id: number;
  name: string;
  email: string;
  phone?: string;
  status: 'active' | 'suspended';
  roles: string[];
  created_at: string;
}

export interface AdminMonitoringResponse {
  finance: {
    net_platform_cash: number;
    pending_payouts_count: number;
    pending_returns_count: number;
    pending_refund_amount: number;
    pending_tariff_proposals: number;
    walk_in_shipping_revenue: number;
  };
  logistics: {
    total_shipments: number;
    walk_in_count: number;
    pending_pickup: number;
    in_transit: number;
    delivered: number;
  };
  moderation: {
    requested_returns: number;
    moderator_approved_returns: number;
    seller_rejected_returns: number;
    archived_products: number;
    hidden_reviews: number;
  };
  return_policy: GlobalReturnPolicy;
  recent_returns: Array<{
    id: number;
    return_number: string;
    order_number?: string;
    buyer_name: string;
    store_name: string;
    status: string;
    refund_amount: number;
    created_at?: string;
  }>;
  recent_shipments: Array<{
    id: number;
    tracking_number: string;
    shipment_type: string;
    status: string;
    courier_name: string;
    service_name: string;
    shipping_cost: number;
    created_at?: string;
  }>;
  recent_ledger: Array<{
    id: number;
    entry_type: string;
    direction: string;
    amount: number;
    idempotency_key: string;
    created_at?: string;
  }>;
}

export const adminApi = {
  async getOverview() {
    const res = await apiClient.get<ApiResponse<AdminOverviewResponse>>('/admin/overview');
    return res.data;
  },

  async getSellerApplications(status?: string) {
    const res = await apiClient.get<ApiResponse<any[]>>('/admin/seller-applications', {
      params: status && status !== 'all' ? { status } : undefined,
    });
    return res.data;
  },

  async approveSeller(id: number) {
    const res = await apiClient.post<ApiResponse<any>>(`/admin/seller-applications/${id}/approve`);
    return res.data;
  },

  async rejectSeller(id: number, reason: string) {
    const res = await apiClient.post<ApiResponse<any>>(`/admin/seller-applications/${id}/reject`, {
      reason,
    });
    return res.data;
  },

  async getCategories() {
    const res = await apiClient.get<ApiResponse<any[]>>('/admin/categories');
    return res.data;
  },

  async createCategory(data: {
    name: string;
    description?: string;
    status?: 'active' | 'inactive';
    sort_order?: number;
  }) {
    const res = await apiClient.post<ApiResponse<any>>('/admin/categories', data);
    return res.data;
  },

  async updateCategory(
    id: number,
    data: {
      name?: string;
      description?: string;
      status?: 'active' | 'inactive';
      sort_order?: number;
    }
  ) {
    const res = await apiClient.put<ApiResponse<any>>(`/admin/categories/${id}`, data);
    return res.data;
  },

  async deleteCategory(id: number) {
    const res = await apiClient.delete<ApiResponse<null>>(`/admin/categories/${id}`);
    return res.data;
  },

  async getUsers(params?: { q?: string; role?: string; status?: string }) {
    const res = await apiClient.get<
      ApiResponse<{ users: AdminUserItem[]; available_roles: AdminRoleOption[] }>
    >('/admin/users', { params });
    return res.data;
  },

  async createUser(data: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: 'admin' | 'finance' | 'moderator' | 'anterin_operator' | 'courier' | 'seller';
    store_name?: string;
  }) {
    const res = await apiClient.post<ApiResponse<AdminUserItem>>('/admin/users', data);
    return res.data;
  },

  async updateUserStatus(id: number, status: 'active' | 'suspended') {
    const res = await apiClient.patch<ApiResponse<{ id: number; status: string }>>(
      `/admin/users/${id}/status`,
      { status }
    );
    return res.data;
  },

  async updateUserRoles(id: number, roles: string[]) {
    const res = await apiClient.patch<ApiResponse<{ id: number; roles: string[] }>>(
      `/admin/users/${id}/roles`,
      { roles }
    );
    return res.data;
  },

  async getOrders(params?: { q?: string; status?: string }) {
    const res = await apiClient.get<ApiResponse<any[]>>('/admin/orders', { params });
    return res.data;
  },

  async getMonitoring() {
    const res = await apiClient.get<ApiResponse<AdminMonitoringResponse>>('/admin/monitoring');
    return res.data;
  },

  async getReturnPolicy() {
    const res = await apiClient.get<ApiResponse<GlobalReturnPolicy>>('/admin/return-policy');
    return res.data;
  },

  async updateReturnPolicy(payload: {
    min_return_window_days: number;
    max_return_window_days: number;
    require_evidence_image: boolean;
    allowed_reason_codes: string[];
    policy_guidelines: string;
  }) {
    const res = await apiClient.put<ApiResponse<GlobalReturnPolicy>>('/admin/return-policy', payload);
    return res.data;
  },
};
