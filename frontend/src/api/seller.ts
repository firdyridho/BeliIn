import { apiClient } from './client';
import { ApiResponse, Store, Product, SellerApplication, SellerInventoryItem } from '../types';

export interface SellerApplicationPayload {
  store_name: string;
  store_description?: string;
  document_type?: 'ktp' | 'npwp' | 'nib';
  document_number?: string;
}

export interface CreateSellerProductPayload {
  category_id: number;
  name: string;
  description?: string;
  condition: 'new' | 'used';
  weight_gram: number;
  primary_image?: string;
  variants: Array<{
    sku: string;
    variant_name: string;
    price_amount: number;
    compare_at_price_amount?: number | null;
    initial_stock?: number;
  }>;
}

export interface UpdateSellerProductPayload {
  category_id?: number;
  name?: string;
  description?: string;
  condition?: 'new' | 'used';
  status?: 'draft' | 'published' | 'archived';
  weight_gram?: number;
  primary_image?: string;
}

export const sellerApi = {
  async getApplication() {
    const res = await apiClient.get<ApiResponse<SellerApplication>>('/seller/application');
    return res.data;
  },

  async applySeller(data: SellerApplicationPayload) {
    const res = await apiClient.post<ApiResponse<{ seller: SellerApplication; store: Store }>>(
      '/seller/applications',
      data
    );
    return res.data;
  },

  async getStore() {
    const res = await apiClient.get<ApiResponse<Store>>('/seller/store');
    return res.data;
  },

  async updateStore(data: { name?: string; description?: string; logo_path?: string; banner_path?: string }) {
    const res = await apiClient.patch<ApiResponse<Store>>('/seller/store', data);
    return res.data;
  },

  async getMyProducts() {
    const res = await apiClient.get<ApiResponse<Product[]>>('/seller/products');
    return res.data;
  },

  async getProduct(id: number) {
    const res = await apiClient.get<ApiResponse<any>>(`/seller/products/${id}`);
    return res.data;
  },

  async createProduct(data: CreateSellerProductPayload) {
    const res = await apiClient.post<ApiResponse<Product>>('/seller/products', data);
    return res.data;
  },

  async updateProduct(id: number, data: UpdateSellerProductPayload) {
    const res = await apiClient.put<ApiResponse<Product>>(`/seller/products/${id}`, data);
    return res.data;
  },

  async deleteProduct(id: number) {
    const res = await apiClient.delete<ApiResponse<null>>(`/seller/products/${id}`);
    return res.data;
  },

  async getInventory() {
    const res = await apiClient.get<ApiResponse<SellerInventoryItem[]>>('/seller/inventory');
    return res.data;
  },

  async adjustInventory(data: { variant_id: number; quantity_delta: number; reason: string }) {
    const res = await apiClient.post<ApiResponse<SellerInventoryItem>>('/seller/inventory/adjust', data);
    return res.data;
  },
};
