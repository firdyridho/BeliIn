import axios from 'axios';
import { apiClient } from './client';
import { ApiResponse, Cart } from '../types';

export const cartApi = {
  async getCart() {
    const res = await apiClient.get<ApiResponse<Cart>>('/cart');
    return res.data;
  },

  async addItem(data: { product_variant_id: number; quantity: number }) {
    const res = await apiClient.post<ApiResponse<Cart>>('/cart/items', {
      variant_id: data.product_variant_id,
      product_variant_id: data.product_variant_id,
      quantity: data.quantity,
    });
    return res.data;
  },

  async updateItem(
    itemId: number,
    data: { quantity: number },
    fallback?: { productVariantId: number; currentQuantity: number }
  ) {
    try {
      const res = await apiClient.put<ApiResponse<Cart>>(`/cart/items/${itemId}`, data);
      return res.data;
    } catch (err) {
      // Backend CartController exposes POST /cart/items and DELETE /cart/items/{id}.
      // If PUT /cart/items/{id} is unavailable (404/405), adjust cleanly via add/remove + getCart.
      if (
        fallback &&
        axios.isAxiosError(err) &&
        (err.response?.status === 404 || err.response?.status === 405)
      ) {
        const delta = data.quantity - fallback.currentQuantity;
        if (delta > 0) {
          await apiClient.post('/cart/items', {
            variant_id: fallback.productVariantId,
            product_variant_id: fallback.productVariantId,
            quantity: delta,
          });
        } else if (delta < 0 && data.quantity >= 1) {
          await apiClient.delete(`/cart/items/${itemId}`);
          await apiClient.post('/cart/items', {
            variant_id: fallback.productVariantId,
            product_variant_id: fallback.productVariantId,
            quantity: data.quantity,
          });
        }
        const refreshed = await apiClient.get<ApiResponse<Cart>>('/cart');
        return refreshed.data;
      }
      throw err;
    }
  },

  async removeItem(itemId: number) {
    const res = await apiClient.delete<ApiResponse<Cart>>(`/cart/items/${itemId}`);
    return res.data;
  },
};
