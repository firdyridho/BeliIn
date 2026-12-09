import { apiClient } from './client';
import { ApiResponse, User, UserAddress } from '../types';

export interface AddressPayload {
  recipient_name?: string;
  receiver_name?: string;
  phone?: string;
  phone_number?: string;
  address_line?: string;
  full_address?: string;
  province?: string;
  city: string;
  district?: string;
  village?: string;
  postal_code: string;
  latitude?: number | null;
  longitude?: number | null;
  is_default?: boolean;
}

export const authApi = {
  async register(data: { name: string; email: string; password: string; password_confirmation: string; phone?: string }) {
    const res = await apiClient.post<ApiResponse<{ user: User; token: string }>>('/auth/register', data);
    return res.data;
  },

  async login(data: { email?: string; login?: string; password: string }) {
    const payload = {
      login: data.login || data.email,
      email: data.email || data.login,
      password: data.password,
    };
    const res = await apiClient.post<
      ApiResponse<{
        requires_2fa?: boolean;
        challenge_token?: string;
        email?: string;
        user?: User;
        token?: string;
      }>
    >('/auth/login', payload);
    return res.data;
  },

  async verifyTwoFactorLogin(data: { challenge_token: string; code: string }) {
    const res = await apiClient.post<
      ApiResponse<{ user: User; token: string; used_recovery_code?: boolean }>
    >('/auth/login/2fa', data);
    return res.data;
  },

  async getTwoFactorStatus() {
    const res = await apiClient.get<
      ApiResponse<{
        enabled: boolean;
        enabled_at?: string | null;
        recovery_codes_remaining: number;
      }>
    >('/auth/2fa/status');
    return res.data;
  },

  async setupTwoFactor() {
    const res = await apiClient.post<
      ApiResponse<{
        secret: string;
        otpauth_uri: string;
        issuer: string;
        account: string;
      }>
    >('/auth/2fa/setup');
    return res.data;
  },

  async enableTwoFactor(code: string) {
    const res = await apiClient.post<
      ApiResponse<{ user: User; two_factor_enabled: boolean; recovery_codes: string[] }>
    >('/auth/2fa/enable', { code });
    return res.data;
  },

  async disableTwoFactor(password: string) {
    const res = await apiClient.post<ApiResponse<{ user: User; two_factor_enabled: boolean }>>(
      '/auth/2fa/disable',
      { password }
    );
    return res.data;
  },

  async getMe() {
    const res = await apiClient.get<ApiResponse<User>>('/auth/me');
    return res.data;
  },

  async updateProfile(data: { name: string; phone?: string }) {
    const res = await apiClient.put<ApiResponse<User>>('/auth/profile', data);
    return res.data;
  },

  async updatePassword(data: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }) {
    const res = await apiClient.put<ApiResponse<null>>('/auth/password', data);
    return res.data;
  },

  async logout() {
    const res = await apiClient.post<ApiResponse<null>>('/auth/logout');
    return res.data;
  },

  async getAddresses() {
    const res = await apiClient.get<ApiResponse<UserAddress[]>>('/addresses');
    return res.data;
  },

  async createAddress(data: AddressPayload) {
    const res = await apiClient.post<ApiResponse<UserAddress>>('/addresses', data);
    return res.data;
  },

  async updateAddress(id: number, data: Partial<AddressPayload>) {
    const res = await apiClient.put<ApiResponse<UserAddress>>(`/addresses/${id}`, data);
    return res.data;
  },

  async setDefaultAddress(id: number) {
    const res = await apiClient.patch<ApiResponse<UserAddress>>(`/addresses/${id}/default`);
    return res.data;
  },

  async deleteAddress(id: number) {
    const res = await apiClient.delete<ApiResponse<null>>(`/addresses/${id}`);
    return res.data;
  },
};
