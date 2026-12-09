import { apiClient } from './client';
import { ApiResponse } from '../types';

export interface CourierSummary {
  id: number;
  name: string;
  email: string;
  phone?: string;
  status: string;
  active_shipments_count: number;
}

export interface LogisticsOverviewResponse {
  summary: {
    pending_pickup: number;
    in_transit: number;
    out_for_delivery: number;
    delivered: number;
    unassigned: number;
    total_shipments: number;
  };
  couriers: CourierSummary[];
  is_operator: boolean;
}

export const logisticsApi = {
  async getOverview() {
    const res = await apiClient.get<ApiResponse<LogisticsOverviewResponse>>('/logistics/overview');
    return res.data;
  },

  async getShipments(params?: { status?: string; courier_id?: string; q?: string }) {
    const res = await apiClient.get<ApiResponse<any[]>>('/logistics/shipments', { params });
    return res.data;
  },

  async assignCourier(shipmentId: number, courierId: number) {
    const res = await apiClient.post<ApiResponse<any>>(`/logistics/shipments/${shipmentId}/assign`, {
      courier_id: courierId,
    });
    return res.data;
  },

  async updateStatus(
    shipmentId: number,
    data: {
      event_code: 'PICKED_UP' | 'IN_TRANSIT' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'FAILED' | 'RETURNED';
      location: string;
      description: string;
      delivery_proof_note?: string;
      delivery_proof_image?: string;
    }
  ) {
    const res = await apiClient.post<ApiResponse<any>>(
      `/logistics/shipments/${shipmentId}/events`,
      data
    );
    return res.data;
  },

  async uploadProof(file: File) {
    const formData = new FormData();
    formData.append('image', file);
    const res = await apiClient.post<ApiResponse<{ path: string; url: string }>>(
      '/logistics/media/upload',
      formData
    );
    return res.data;
  },
};
