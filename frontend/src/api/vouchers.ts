import { apiClient } from './client';
import { ApiResponse } from '../types';

export interface VoucherItem {
  id: number;
  code: string;
  title: string;
  discount_type: 'fixed' | 'percent';
  discount_value: number;
  min_subtotal: number;
  max_discount?: number | null;
  usage_limit?: number | null;
  used_count?: number;
  is_active?: boolean;
}

export interface ValidatedVoucherResult {
  code: string;
  title: string;
  discount_type: 'fixed' | 'percent';
  discount_amount: number;
}

export const vouchersApi = {
  getPublicVouchers: async () => {
    const res = await apiClient.get<ApiResponse<VoucherItem[]>>('/vouchers');
    return res.data;
  },

  validateCode: async (code: string, subtotal: number) => {
    const res = await apiClient.post<ApiResponse<ValidatedVoucherResult>>('/vouchers/validate', {
      code,
      subtotal,
    });
    return res.data;
  },

  adminGetVouchers: async () => {
    const res = await apiClient.get<ApiResponse<VoucherItem[]>>('/admin/vouchers');
    return res.data;
  },

  adminCreateVoucher: async (payload: {
    code: string;
    title: string;
    discount_type: 'fixed' | 'percent';
    discount_value: number;
    min_subtotal?: number;
    max_discount?: number | null;
    usage_limit?: number | null;
  }) => {
    const res = await apiClient.post<ApiResponse<VoucherItem>>('/admin/vouchers', payload);
    return res.data;
  },

  adminToggleVoucher: async (id: number) => {
    const res = await apiClient.patch<ApiResponse<VoucherItem>>(`/admin/vouchers/${id}/toggle`);
    return res.data;
  },

  adminDeleteVoucher: async (id: number) => {
    const res = await apiClient.delete<ApiResponse<null>>(`/admin/vouchers/${id}`);
    return res.data;
  },
};
