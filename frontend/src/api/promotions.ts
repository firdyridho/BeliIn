import { apiClient } from './client';
import { Product } from '../types';

export interface HomeBannerItem {
  id: string;
  ad_id?: number;
  source: 'admin' | 'seller_ad';
  store_name?: string;
  title: string;
  subtitle?: string | null;
  badge_text?: string | null;
  cta_label: string;
  cta_url: string;
  image_url?: string | null;
  bg_gradient: string;
}

export interface PromoEventItem {
  id: number;
  title: string;
  slug?: string;
  subtitle?: string | null;
  badge_text: string;
  banner_image_url?: string | null;
  bg_gradient?: string;
  discount_percent: number;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active?: boolean;
  is_featured?: boolean;
  products_count?: number;
}

export interface HomeShowcasePayload {
  top_bar: {
    title: string;
    subtitle?: string | null;
    cta_url: string;
  } | null;
  hero_banners: HomeBannerItem[];
  promo_splits: HomeBannerItem[];
  featured_event: PromoEventItem | null;
  events: PromoEventItem[];
  discounted_products: Product[];
  promoted_products: Product[];
}

export interface AdminBannerRecord {
  id: number;
  title: string;
  subtitle?: string | null;
  badge_text?: string | null;
  cta_label: string;
  cta_url: string;
  image_url?: string | null;
  bg_gradient: string;
  placement: 'top_bar' | 'hero_main' | 'hero_side' | 'promo_split';
  sort_order: number;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active: boolean;
}

export interface SellerAdRecord {
  id: number;
  store_id: number;
  product_id?: number | null;
  title: string;
  subtitle?: string | null;
  badge_text: string;
  image_url?: string | null;
  cta_url?: string | null;
  placement: 'hero_carousel' | 'promo_split' | 'featured_product';
  discount_percent?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  status: 'active' | 'paused' | 'rejected';
  views_count: number;
  clicks_count: number;
  store?: { id: number; name: string; slug: string };
  product?: { id: number; name: string; slug: string } | null;
}

export const promotionsApi = {
  getHomeShowcase: async (): Promise<{ data: HomeShowcasePayload }> => {
    const res = await apiClient.get('/promotions/home');
    return res.data;
  },

  trackAdClick: async (adId: number) => {
    const res = await apiClient.post(`/promotions/ads/${adId}/click`);
    return res.data;
  },

  // Admin Banners
  adminGetBanners: async (): Promise<{ data: AdminBannerRecord[] }> => {
    const res = await apiClient.get('/admin/banners');
    return res.data;
  },
  adminCreateBanner: async (payload: Partial<AdminBannerRecord>) => {
    const res = await apiClient.post('/admin/banners', payload);
    return res.data;
  },
  adminUpdateBanner: async (id: number, payload: Partial<AdminBannerRecord>) => {
    const res = await apiClient.put(`/admin/banners/${id}`, payload);
    return res.data;
  },
  adminDeleteBanner: async (id: number) => {
    const res = await apiClient.delete(`/admin/banners/${id}`);
    return res.data;
  },
  adminUploadBannerImage: async (file: File): Promise<{ data: { path: string; url: string } }> => {
    const form = new FormData();
    form.append('image', file);
    const res = await apiClient.post('/admin/banners/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  // Admin Events
  adminGetEvents: async (): Promise<{ data: PromoEventItem[] }> => {
    const res = await apiClient.get('/admin/events');
    return res.data;
  },
  adminCreateEvent: async (payload: Partial<PromoEventItem> & { product_ids?: number[] }) => {
    const res = await apiClient.post('/admin/events', payload);
    return res.data;
  },
  adminUpdateEvent: async (id: number, payload: Partial<PromoEventItem> & { product_ids?: number[] }) => {
    const res = await apiClient.put(`/admin/events/${id}`, payload);
    return res.data;
  },
  adminDeleteEvent: async (id: number) => {
    const res = await apiClient.delete(`/admin/events/${id}`);
    return res.data;
  },

  // Admin Seller Ads Moderation
  adminGetSellerAds: async (): Promise<{ data: SellerAdRecord[] }> => {
    const res = await apiClient.get('/admin/seller-ads');
    return res.data;
  },
  adminUpdateSellerAdStatus: async (id: number, status: 'active' | 'paused' | 'rejected') => {
    const res = await apiClient.patch(`/admin/seller-ads/${id}/status`, { status });
    return res.data;
  },

  // Seller Ads & Discounts
  sellerGetEvents: async (): Promise<{ data: PromoEventItem[] }> => {
    const res = await apiClient.get('/seller/events');
    return res.data;
  },
  sellerGetAds: async (): Promise<{ data: SellerAdRecord[] }> => {
    const res = await apiClient.get('/seller/ads');
    return res.data;
  },
  sellerCreateAd: async (payload: Partial<SellerAdRecord>) => {
    const res = await apiClient.post('/seller/ads', payload);
    return res.data;
  },
  sellerUpdateAd: async (id: number, payload: Partial<SellerAdRecord>) => {
    const res = await apiClient.put(`/seller/ads/${id}`, payload);
    return res.data;
  },
  sellerDeleteAd: async (id: number) => {
    const res = await apiClient.delete(`/seller/ads/${id}`);
    return res.data;
  },
  sellerUploadBannerImage: async (file: File): Promise<{ data: { path: string; url: string } }> => {
    const form = new FormData();
    form.append('image', file);
    const res = await apiClient.post('/seller/banners/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
  sellerUpdateProductDiscount: async (
    productId: number,
    payload: {
      discount_percent?: number | null;
      discount_starts_at?: string | null;
      discount_ends_at?: string | null;
      promo_event_id?: number | null;
    }
  ) => {
    const res = await apiClient.patch(`/seller/products/${productId}/discount`, payload);
    return res.data;
  },
};
