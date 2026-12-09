import { apiClient } from './client';
import { ApiResponse } from '../types';

export interface UserNotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  is_read: boolean;
  read_at?: string | null;
  created_at?: string;
}

export interface NotificationsResponse {
  unread_count: number;
  notifications: UserNotificationItem[];
}

export const notificationsApi = {
  getAll: async () => {
    const res = await apiClient.get<ApiResponse<NotificationsResponse>>('/notifications');
    return res.data;
  },

  markRead: async (id: number) => {
    const res = await apiClient.post<ApiResponse<{ id: number; is_read: boolean }>>(
      `/notifications/${id}/read`
    );
    return res.data;
  },

  markAllRead: async () => {
    const res = await apiClient.post<ApiResponse<null>>('/notifications/read-all');
    return res.data;
  },
};
