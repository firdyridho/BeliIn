import { apiClient } from './client';

export interface InternalRecipientGroup {
  role: string;
  label: string;
  users: Array<{ id: number; name: string; email: string }>;
}

export interface InternalThreadItem {
  id: number;
  subject: string;
  sender_id: number;
  sender_name?: string | null;
  sender_role?: string | null;
  recipient_id?: number | null;
  recipient_name?: string | null;
  target_role?: string | null;
  allow_reply: boolean;
  can_reply: boolean;
  peer_name: string;
  peer_role_label: string;
  peer_online: boolean;
  unread_count: number;
  last_message_preview?: string | null;
  last_message_at?: string | null;
}

export interface InternalMessageItem {
  id: number;
  sender_id: number;
  sender_name?: string | null;
  sender_role?: string | null;
  body: string;
  delivery_status: 'sent' | 'delivered' | 'read';
  created_at?: string | null;
}

export interface PayoutInvoiceData {
  invoice_number: string;
  reference_number: string;
  status: string;
  issued_at: string;
  processed_at?: string | null;
  amount: number;
  fee_amount: number;
  net_amount: number;
  notes?: string | null;
  store: {
    name: string;
    city: string;
    owner_name: string;
    owner_email: string;
  };
  payout_account: {
    account_type: string;
    provider_name: string;
    holder_name: string;
    account_number_masked: string;
  };
}

export const internalCommsApi = {
  getRecipients: async (): Promise<{
    data: { actor_role: string; allowed_roles: InternalRecipientGroup[] };
  }> => {
    const res = await apiClient.get('/internal-comms/recipients');
    return res.data;
  },

  getThreads: async (): Promise<{ data: InternalThreadItem[] }> => {
    const res = await apiClient.get('/internal-comms/threads');
    return res.data;
  },

  send: async (payload: {
    target_role: string;
    recipient_user_id?: number;
    broadcast?: boolean;
    subject: string;
    body: string;
    allow_reply: boolean;
  }) => {
    const res = await apiClient.post('/internal-comms/send', payload);
    return res.data;
  },

  getThreadDetail: async (
    id: number
  ): Promise<{ data: { thread: InternalThreadItem; messages: InternalMessageItem[] } }> => {
    const res = await apiClient.get(`/internal-comms/threads/${id}`);
    return res.data;
  },

  reply: async (id: number, body: string): Promise<{ data: InternalMessageItem }> => {
    const res = await apiClient.post(`/internal-comms/threads/${id}/reply`, { body });
    return res.data;
  },

  getSellerPayoutInvoice: async (payoutId: number): Promise<{ data: PayoutInvoiceData }> => {
    const res = await apiClient.get(`/seller/payouts/${payoutId}/invoice`);
    return res.data;
  },
};
