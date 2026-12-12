import { apiClient } from './client';
import { ApiResponse, GlobalReturnPolicy, ReturnRequestItem } from '../types';

export interface ModerationOverviewResponse {
  summary: {
    published_products: number;
    archived_products: number;
    published_reviews: number;
    hidden_reviews: number;
    disputed_returns: number;
    resolved_disputes: number;
  };
}

export interface ModerationProductItem {
  id: number;
  name: string;
  slug: string;
  status: 'published' | 'archived' | 'draft';
  condition: string;
  store_name: string;
  store_slug?: string;
  category_name: string;
  min_price: number;
  primary_image?: string | null;
  created_at?: string;
}

export interface ModerationReviewItem {
  id: number;
  product_name: string;
  product_slug?: string;
  store_name: string;
  buyer_name: string;
  rating: number;
  comment?: string | null;
  images?: string[];
  seller_reply?: string | null;
  status: 'published' | 'hidden';
  created_at?: string;
}

export const moderationApi = {
  getOverview: async () => {
    const res = await apiClient.get<ApiResponse<ModerationOverviewResponse>>('/moderation/overview');
    return res.data;
  },

  getProducts: async (params?: { status?: string; q?: string }) => {
    const res = await apiClient.get<ApiResponse<ModerationProductItem[]>>('/moderation/products', {
      params,
    });
    return res.data;
  },

  updateProductStatus: async (id: number, status: 'published' | 'archived' | 'draft', reason?: string) => {
    const res = await apiClient.patch<ApiResponse<{ id: number; status: string }>>(
      `/moderation/products/${id}/status`,
      { status, reason }
    );
    return res.data;
  },

  getReviews: async (params?: { status?: string; q?: string }) => {
    const res = await apiClient.get<ApiResponse<ModerationReviewItem[]>>('/moderation/reviews', {
      params,
    });
    return res.data;
  },

  updateReviewStatus: async (id: number, status: 'published' | 'hidden') => {
    const res = await apiClient.patch<ApiResponse<{ id: number; status: string }>>(
      `/moderation/reviews/${id}/status`,
      { status }
    );
    return res.data;
  },

  getDisputes: async (params?: { status?: string; q?: string }) => {
    const res = await apiClient.get<ApiResponse<ReturnRequestItem[]>>('/moderation/disputes', {
      params,
    });
    return res.data;
  },

  verifyReturn: async (
    id: number,
    payload: { decision: 'approve' | 'reject'; moderator_note: string }
  ) => {
    const res = await apiClient.post<ApiResponse<{ id: number; status: string }>>(
      `/moderation/disputes/${id}/verify`,
      payload
    );
    return res.data;
  },

  resolveDispute: async (
    id: number,
    payload: { decision: 'escalate_refund' | 'close'; moderator_note: string }
  ) => {
    const res = await apiClient.post<ApiResponse<{ id: number; status: string }>>(
      `/moderation/disputes/${id}/escalate`,
      payload
    );
    return res.data;
  },

  getReturnPolicy: async () => {
    const res = await apiClient.get<ApiResponse<GlobalReturnPolicy>>('/moderation/return-policy');
    return res.data;
  },

  updateReturnPolicy: async (payload: {
    min_return_window_days: number;
    max_return_window_days: number;
    require_evidence_image: boolean;
    allowed_reason_codes: string[];
    policy_guidelines: string;
  }) => {
    const res = await apiClient.put<ApiResponse<GlobalReturnPolicy>>(
      '/moderation/return-policy',
      payload
    );
    return res.data;
  },
};
