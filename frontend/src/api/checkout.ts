import { apiClient } from './client';
import { ApiResponse, CheckoutFeePolicy, CheckoutRequest, Order, ShippingServiceOption } from '../types';

export const checkoutApi = {
  async getFeePolicy() {
    const res = await apiClient.get<ApiResponse<CheckoutFeePolicy>>('/checkout/fee-policy');
    return res.data;
  },

  async getRates(params: {
    store_id?: number;
    origin_city?: string;
    origin_lat?: number;
    origin_lng?: number;
    destination_city: string;
    destination_lat?: number;
    destination_lng?: number;
    total_weight: number;
  }) {
    const res = await apiClient.get<ApiResponse<ShippingServiceOption[]>>('/shipping/rates', { params });
    return res.data;
  },

  async processCheckout(payload: CheckoutRequest) {
    const res = await apiClient.post<ApiResponse<Order>>('/checkout', payload);
    return res.data;
  },
};
