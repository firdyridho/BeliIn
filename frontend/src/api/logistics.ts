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

export interface LogisticsServiceOption {
  id: number;
  service_code: string;
  service_name: string;
  estimated_min_days: number;
  estimated_max_days: number;
}

export interface LogisticsOverviewResponse {
  summary: {
    pending_pickup: number;
    in_transit: number;
    out_for_delivery: number;
    delivered: number;
    unassigned: number;
    walk_in_count?: number;
    total_shipments: number;
  };
  couriers: CourierSummary[];
  services?: LogisticsServiceOption[];
  is_operator: boolean;
}

export interface AnterinTariffRule {
  service_code: string;
  service_name: string;
  base_fee: number;
  per_km_rate: number;
  per_kg_rate: number;
  min_fee: number;
  estimated_min_days: number;
  estimated_max_days: number;
  updated_at?: string | null;
}

export interface AnterinTariffProposal {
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

export const logisticsApi = {
  async getOverview() {
    const res = await apiClient.get<ApiResponse<LogisticsOverviewResponse>>('/logistics/overview');
    return res.data;
  },

  async getShipments(params?: {
    status?: string;
    courier_id?: string;
    shipment_type?: string;
    q?: string;
  }) {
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
      courier_lat?: number;
      courier_lng?: number;
    }
  ) {
    const res = await apiClient.post<ApiResponse<any>>(
      `/logistics/shipments/${shipmentId}/events`,
      data
    );
    return res.data;
  },

  async updateCourierLocation(shipmentId: number, courier_lat: number, courier_lng: number) {
    const res = await apiClient.post<ApiResponse<any>>(
      `/logistics/shipments/${shipmentId}/location`,
      { courier_lat, courier_lng }
    );
    return res.data;
  },

  async createWalkInShipment(data: {
    shipping_service_id: number;
    sender_name: string;
    sender_phone: string;
    sender_city: string;
    sender_address: string;
    sender_lat?: number | null;
    sender_lng?: number | null;
    recipient_name: string;
    recipient_phone: string;
    recipient_city: string;
    recipient_address: string;
    recipient_lat?: number | null;
    recipient_lng?: number | null;
    weight_gram: number;
    package_notes?: string;
    is_paid?: boolean;
    courier_id?: number | null;
  }) {
    const res = await apiClient.post<ApiResponse<any>>('/logistics/walk-in-shipments', data);
    return res.data;
  },

  async getTariffs() {
    const res = await apiClient.get<
      ApiResponse<{ rules: AnterinTariffRule[]; proposals: AnterinTariffProposal[] }>
    >('/logistics/tariffs');
    return res.data;
  },

  async proposeTariff(data: {
    service_code: 'reg' | 'sameday' | 'instant' | 'cargo';
    base_fee: number;
    per_km_rate: number;
    per_kg_rate: number;
    min_fee: number;
    estimated_min_days?: number;
    estimated_max_days?: number;
    reason: string;
  }) {
    const res = await apiClient.post<ApiResponse<AnterinTariffProposal>>(
      '/logistics/tariff-proposals',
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
