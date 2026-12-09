import { apiClient } from './client';
import { ApiResponse, ProductReviewItem } from '../types';

export interface ProductReviewsResponse {
  summary: {
    average_rating: number;
    reviews_count: number;
    distribution: Record<string, number>;
  };
  reviews: ProductReviewItem[];
}

export interface SellerReviewsResponse {
  summary: {
    average_rating: number;
    total_reviews: number;
    unreplied_count: number;
  };
  reviews: ProductReviewItem[];
}

export const reviewsApi = {
  getProductReviews: async (idOrSlug: string | number) => {
    const res = await apiClient.get<ApiResponse<ProductReviewsResponse>>(
      `/products/${idOrSlug}/reviews`
    );
    return res.data;
  },

  uploadImage: async (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    const res = await apiClient.post<ApiResponse<{ path: string; url: string }>>(
      '/reviews/media/upload',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data;
  },

  submitReview: async (payload: {
    order_item_id: number;
    rating: number;
    comment?: string;
    images?: string[];
  }) => {
    const res = await apiClient.post<ApiResponse<ProductReviewItem>>('/reviews', payload);
    return res.data;
  },

  getSellerReviews: async () => {
    const res = await apiClient.get<ApiResponse<SellerReviewsResponse>>('/seller/reviews');
    return res.data;
  },

  replyReview: async (reviewId: number, reply: string) => {
    const res = await apiClient.post<ApiResponse<ProductReviewItem>>(
      `/seller/reviews/${reviewId}/reply`,
      { reply }
    );
    return res.data;
  },
};
