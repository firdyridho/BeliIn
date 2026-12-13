import { apiClient } from './client';
import { ApiResponse, Category, Product, Store } from '../types';

export interface GetProductsParams {
  category_id?: number;
  search?: string;
  q?: string;
  page?: number;
  per_page?: number;
  is_local?: boolean;
  locations?: string[];
  payment_methods?: string[];
  shipping_options?: string[];
  promo_programs?: string[];
  min_price?: number;
  max_price?: number;
  promo?: string;
  discounted?: boolean;
}

export const catalogApi = {
  async getCategories() {
    const res = await apiClient.get<ApiResponse<Category[]>>('/categories');
    return res.data;
  },

  async getProducts(params?: GetProductsParams) {
    const qParams: Record<string, any> = {};

    if (params?.category_id !== undefined) qParams.category_id = params.category_id;
    if (params?.promo) qParams.promo = params.promo;
    if (params?.discounted) qParams.discounted = 1;
    if (params?.q) {
      qParams.q = params.q;
    } else if (params?.search) {
      qParams.q = params.search;
    }
    if (params?.page !== undefined) qParams.page = params.page;
    if (params?.per_page !== undefined) qParams.per_page = params.per_page;
    if (params?.is_local) qParams.is_local = 1;
    if (params?.locations?.length) qParams.locations = params.locations;
    if (params?.payment_methods?.length) qParams.payment_methods = params.payment_methods;
    if (params?.shipping_options?.length) qParams.shipping_options = params.shipping_options;
    if (params?.promo_programs?.length) qParams.promo_programs = params.promo_programs;
    if (params?.min_price !== undefined) qParams.min_price = params.min_price;
    if (params?.max_price !== undefined) qParams.max_price = params.max_price;

    const res = await apiClient.get<ApiResponse<Product[]>>('/products', { params: qParams });
    return res.data;
  },

  async getProduct(idOrSlug: number | string) {
    const res = await apiClient.get<ApiResponse<Product>>(`/products/${idOrSlug}`);
    return res.data;
  },

  async getStoreBySlug(slug: string) {
    const res = await apiClient.get<ApiResponse<Store>>(`/stores/${slug}`);
    return res.data;
  },

  async getStoreProducts(slug: string, params?: { page?: number }) {
    const res = await apiClient.get<ApiResponse<Product[]>>(`/stores/${slug}/products`, { params });
    return res.data;
  },
};
