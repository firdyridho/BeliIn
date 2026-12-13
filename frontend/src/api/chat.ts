import { apiClient } from './client';

export interface ChatConversationItem {
  id: number;
  conversation_type: 'buyer_seller' | 'support_moderator';
  subject?: string | null;
  status: 'open' | 'resolved';
  store_id?: number | null;
  store_name?: string | null;
  store_slug?: string | null;
  store_logo?: string | null;
  user_id: number;
  user_name?: string | null;
  assigned_moderator_id?: number | null;
  assigned_moderator_name?: string | null;
  peer_name: string;
  peer_online: boolean;
  peer_is_typing: boolean;
  unread_count: number;
  last_message_preview?: string | null;
  last_message_at?: string | null;
}

export interface ChatMessageItem {
  id: number;
  conversation_id: number;
  sender_id: number;
  sender_name?: string | null;
  sender_role: 'buyer' | 'seller' | 'moderator';
  body: string;
  product?: {
    id: number;
    name: string;
    slug: string;
    price?: number;
    image?: string | null;
  } | null;
  delivery_status: 'sent' | 'delivered' | 'read';
  delivered_at?: string | null;
  read_at?: string | null;
  created_at?: string | null;
}

export interface RealtimePulsePayload {
  unread_chat_count: number;
  unread_notifications_count: number;
  server_time: string;
}

export const chatApi = {
  pulse: async (): Promise<{ data: RealtimePulsePayload }> => {
    const res = await apiClient.get('/realtime/pulse');
    return res.data;
  },

  getConversations: async (
    scope: 'all' | 'buyer' | 'seller' | 'moderator' = 'all'
  ): Promise<{ data: ChatConversationItem[] }> => {
    const res = await apiClient.get('/chat/conversations', { params: { scope } });
    return res.data;
  },

  startOrGet: async (payload: {
    conversation_type: 'buyer_seller' | 'support_moderator';
    store_id?: number;
    subject?: string;
  }): Promise<{ data: ChatConversationItem }> => {
    const res = await apiClient.post('/chat/conversations', payload);
    return res.data;
  },

  getConversationDetail: async (
    id: number
  ): Promise<{ data: { conversation: ChatConversationItem; messages: ChatMessageItem[] } }> => {
    const res = await apiClient.get(`/chat/conversations/${id}`);
    return res.data;
  },

  sendMessage: async (
    id: number,
    payload: { body: string; product_id?: number }
  ): Promise<{ data: ChatMessageItem }> => {
    const res = await apiClient.post(`/chat/conversations/${id}/messages`, payload);
    return res.data;
  },

  setTyping: async (id: number, isTyping: boolean) => {
    const res = await apiClient.post(`/chat/conversations/${id}/typing`, { is_typing: isTyping });
    return res.data;
  },

  markRead: async (id: number) => {
    const res = await apiClient.post(`/chat/conversations/${id}/read`);
    return res.data;
  },
};
