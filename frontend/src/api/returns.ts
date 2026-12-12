import { apiClient } from './client';
import { ApiResponse, GlobalReturnPolicy, ReturnRequestItem } from '../types';

export const RETURN_REASON_LABELS: Record<string, string> = {
  damaged: 'Barang Rusak / Cacat Fisik',
  wrong_item: 'Barang Tidak Sesuai / Salah Kirim',
  not_as_described: 'Tidak Sesuai Deskripsi Produk',
  missing_parts: 'Bagian / Kelengkapan Kurang',
  other: 'Alasan Lainnya',
};

export const RETURN_STATUS_LABELS: Record<string, { label: string; tone: string }> = {
  requested: { label: 'Menunggu Cek Moderator', tone: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  moderator_approved: { label: 'Lolos Standar (Menunggu Toko)', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  moderator_rejected: { label: 'Ditolak Moderator', tone: 'bg-rose-50 text-rose-700 border-rose-200' },
  seller_approved: { label: 'Disetujui Toko (Siap Finance)', tone: 'bg-blue-50 text-blue-700 border-blue-200' },
  seller_rejected: { label: 'Ditolak Toko (Sengketa)', tone: 'bg-rose-50 text-rose-700 border-rose-200' },
  refunded: { label: 'Dana Dikembalikan', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  closed: { label: 'Ditutup', tone: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export const returnsApi = {
  getGlobalPolicy: async () => {
    const res = await apiClient.get<ApiResponse<GlobalReturnPolicy>>('/return-policy');
    return res.data;
  },

  uploadEvidence: async (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    const res = await apiClient.post<ApiResponse<{ path: string; url: string }>>(
      '/returns/media/upload',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data;
  },

  getBuyerReturns: async () => {
    const res = await apiClient.get<ApiResponse<ReturnRequestItem[]>>('/returns');
    return res.data;
  },

  createReturn: async (payload: {
    seller_order_id: number;
    reason_code: string;
    reason_detail: string;
    evidence_image?: string;
  }) => {
    const res = await apiClient.post<ApiResponse<ReturnRequestItem>>('/returns', payload);
    return res.data;
  },

  getSellerReturns: async () => {
    const res = await apiClient.get<ApiResponse<ReturnRequestItem[]>>('/seller/returns');
    return res.data;
  },

  respondReturn: async (
    returnId: number,
    payload: { decision: 'approve' | 'reject'; seller_note?: string }
  ) => {
    const res = await apiClient.post<ApiResponse<ReturnRequestItem>>(
      `/seller/returns/${returnId}/respond`,
      payload
    );
    return res.data;
  },
};
