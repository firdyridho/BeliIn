export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: {
    current_page?: number;
    last_page?: number;
    per_page?: number;
    total?: number;
  };
  errors?: Record<string, string[]>;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  status: 'active' | 'suspended';
  two_factor_enabled?: boolean;
  two_factor_enabled_at?: string | null;
  roles?: string[];
  created_at: string;
}

export interface UserAddress {
  id: number;
  user_id?: number;
  recipient_name?: string;
  receiver_name: string;
  phone?: string;
  phone_number: string;
  address_line?: string;
  full_address: string;
  province?: string;
  city: string;
  district?: string;
  village?: string | null;
  postal_code: string;
  latitude?: number | null;
  longitude?: number | null;
  is_default: boolean;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  products_count?: number;
}

export interface Store {
  id: number;
  seller_id?: number;
  name: string;
  slug: string;
  city?: string;
  province?: string;
  address_line?: string;
  latitude?: number | null;
  longitude?: number | null;
  description?: string;
  logo_path?: string | null;
  banner_path?: string | null;
  status: string;
  rating_summary?: number;
  total_reviews?: number;
  rating_breakdown?: Record<string, number>;
}

export interface SellerApplication {
  id: number;
  user_id: number;
  status: 'pending' | 'verified' | 'rejected';
  verification_level?: string;
  verified_at?: string | null;
  store?: Store | null;
  created_at?: string;
}

export interface SellerInventoryItem {
  id: number;
  product_id?: number;
  product_name?: string;
  product_variant_id: number;
  variant_name?: string;
  sku?: string;
  available_quantity: number;
  reserved_quantity: number;
  sold_quantity: number;
  low_stock_threshold: number;
  updated_at?: string;
}

export interface SellerPayoutAccount {
  id: number;
  seller_id: number;
  account_type: 'card' | 'bank';
  provider_name: string;
  holder_name: string;
  account_number_masked: string;
  account_number_last4: string;
  expiry_month?: string | null;
  expiry_year?: string | null;
  card_theme: 'dark' | 'blue' | 'emerald' | 'amber';
  is_default: boolean;
  status: string;
  created_at?: string;
}

export interface SellerPayout {
  id: number;
  payout_account_id: number;
  reference_number: string;
  amount: number;
  fee_amount: number;
  net_amount: number;
  status: string;
  notes?: string | null;
  processed_at?: string | null;
  created_at?: string;
  payout_account?: SellerPayoutAccount;
}

export interface SellerFinancePolicy {
  commission_mode: 'global' | 'custom';
  min_payout_amount: number;
  seller_payout_fee_type: 'flat' | 'percent';
  seller_payout_fee_value: number;
  payout_auto_approve: boolean;
}

export interface CheckoutFeePolicy {
  commission_mode: 'global' | 'custom';
  buyer_service_fee_type: 'flat' | 'percent';
  buyer_service_fee_value: number;
  buyer_service_fee_max: number | null;
  reservation_ttl_minutes: number;
}

export interface SellerFinanceSummary {
  gross_revenue: number;
  platform_commission: number;
  commission_rate: number;
  net_profit: number;
  settled_net_profit: number;
  adjustments_net?: number;
  pending_balance: number;
  total_withdrawn: number;
  available_balance: number;
  has_payout_account: boolean;
  policy?: SellerFinancePolicy;
}

export interface SellerMonthlySeriesPoint {
  month: string;
  gross_revenue: number;
  net_profit: number;
  orders_count: number;
}

export interface SellerTransactionItem {
  id: string;
  type: 'sale' | 'payout' | 'adjustment';
  reference: string;
  title: string;
  gross_amount: number;
  commission_amount: number;
  net_amount: number;
  status: string;
  order_status: string;
  created_at?: string;
}

export interface SellerFinanceResponse {
  summary: SellerFinanceSummary;
  monthly_series: SellerMonthlySeriesPoint[];
  payout_accounts: SellerPayoutAccount[];
  payouts: SellerPayout[];
  recent_transactions: SellerTransactionItem[];
}

export interface ProductVariant {
  id: number;
  product_id: number;
  sku: string;
  name: string;
  price: number;
  weight_grams: number;
  stock: number;
}

export interface ProductImage {
  id: number;
  product_id: number;
  image_url: string;
  is_primary: boolean;
  sort_order: number;
}

export interface GlobalReturnPolicy {
  min_return_window_days: number;
  max_return_window_days: number;
  require_evidence_image: boolean;
  allowed_reason_codes: string[];
  policy_guidelines: string;
  updated_by_name?: string | null;
  updated_at?: string | null;
}

export interface Product {
  id: number;
  store_id: number;
  category_id: number;
  name: string;
  slug: string;
  description?: string;
  base_price: number;
  min_price?: number;
  max_price?: number;
  original_price?: number | null;
  discount_percent?: number;
  discount_starts_at?: string | null;
  discount_ends_at?: string | null;
  promo_event_id?: number | null;
  store_city?: string | null;
  total_stock?: number;
  average_rating?: number;
  reviews_count?: number;
  return_window_days?: number | null;
  effective_return_window_days?: number;
  return_policy_note?: string | null;
  platform_return_policy?: GlobalReturnPolicy;
  is_active: boolean;
  store?: Store;
  category?: Category;
  variants?: ProductVariant[];
  images?: ProductImage[];
}

export interface CartItem {
  id: number;
  cart_id: number;
  product_id: number;
  product_variant_id: number;
  quantity: number;
  product?: Product;
  variant?: ProductVariant;
}

export interface Cart {
  id: number;
  user_id: number;
  items: CartItem[];
}

export interface ShippingServiceOption {
  shipping_service_id?: number | null;
  rate_key?: string;
  provider_code?: string;
  service_code: string;
  service_name: string;
  provider_name: string;
  etd: string;
  rate: number;
  distance_km?: number;
  origin_city?: string;
  destination_city?: string;
  weight_gram?: number;
}

export interface CheckoutStorePayload {
  store_id: number;
  service_code: string;
  buyer_notes?: string;
}

export interface CheckoutRequest {
  shipping_address_id: number;
  stores: CheckoutStorePayload[];
}

export type OrderStatus =
  | 'pending'
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'refunded';
export type SellerOrderStatus =
  | 'pending'
  | 'awaiting_payment'
  | 'new'
  | 'accepted'
  | 'processing'
  | 'ready_to_ship'
  | 'shipped'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'refunded';
export type PaymentStatus = 'pending' | 'settled' | 'expired' | 'failed' | 'refunded';
export type ShipmentStatus = 'pending' | 'picked_up' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'failed';

export interface ProductReviewItem {
  id: number;
  product_id?: number;
  product_name?: string;
  product_slug?: string;
  rating: number;
  comment?: string | null;
  images?: string[];
  buyer_name?: string;
  variant_name?: string | null;
  seller_reply?: string | null;
  seller_replied_at?: string | null;
  created_at?: string;
}

export interface ReturnRequestItem {
  id: number;
  return_number: string;
  order_id: number;
  order_number?: string;
  seller_order_id: number;
  seller_order_number?: string;
  store_id?: number;
  store_name?: string;
  buyer_id?: number;
  buyer_name?: string;
  buyer_email?: string;
  reason_code: 'damaged' | 'wrong_item' | 'not_as_described' | 'missing_parts' | 'other' | string;
  reason_detail: string;
  evidence_image?: string | null;
  refund_amount: number;
  status:
    | 'requested'
    | 'moderator_approved'
    | 'moderator_rejected'
    | 'seller_approved'
    | 'seller_rejected'
    | 'refunded'
    | 'closed'
    | string;
  moderator_name?: string | null;
  moderator_note?: string | null;
  moderator_reviewed_at?: string | null;
  seller_note?: string | null;
  finance_note?: string | null;
  product_return_policies?: Array<{
    product_name: string;
    return_window_days?: number | null;
    return_policy_note?: string | null;
  }>;
  resolved_by_name?: string | null;
  resolved_at?: string | null;
  created_at?: string;
}

export interface OrderItem {
  id: number;
  seller_order_id?: number;
  product_id: number;
  product_slug?: string;
  product_variant_id?: number;
  name?: string;
  product_name?: string;
  variant_name: string;
  price?: number;
  quantity: number;
  subtotal?: number;
  line_total?: number;
  review?: ProductReviewItem | null;
}

export interface ShipmentTrackingEvent {
  id: number;
  shipment_id: number;
  status: ShipmentStatus;
  location: string;
  description: string;
  event_time: string;
}

export interface Shipment {
  id: number;
  shipment_type?: 'marketplace' | 'walk_in' | string;
  seller_order_id?: number | null;
  shipping_provider_id: number;
  shipping_service_id: number;
  tracking_number: string;
  status: ShipmentStatus;
  shipping_cost: number;
  walk_in_payment_status?: string | null;
  weight_gram?: number;
  package_notes?: string | null;
  origin?: Record<string, any> | null;
  destination?: Record<string, any> | null;
  courier_lat?: number | null;
  courier_lng?: number | null;
  courier_location_updated_at?: string | null;
  recipient_name: string;
  recipient_phone: string;
  recipient_address: string;
  shipped_at?: string;
  delivered_at?: string;
  provider?: {
    id: number;
    code: string;
    name: string;
  };
  service?: {
    id: number;
    service_code: string;
    service_name: string;
  };
  tracking_events?: ShipmentTrackingEvent[];
}

export interface SellerOrder {
  id: number;
  order_id: number;
  order_number?: string;
  store_id: number;
  seller_order_number: string;
  subtotal_amount: number;
  shipping_cost: number;
  shipping_service_code?: string | null;
  total_amount: number;
  status: SellerOrderStatus;
  buyer_notes?: string;
  shipping_address?: Record<string, any> | null;
  store?: Store;
  items?: OrderItem[];
  shipment?: Shipment;
  return_request?: ReturnRequestItem | null;
  created_at?: string;
}

export interface Payment {
  id: number;
  order_id: number;
  provider?: 'midtrans' | 'simulated' | string;
  payment_reference: string;
  payment_method: string;
  channel: string;
  amount: number;
  status: PaymentStatus;
  snap_token?: string | null;
  checkout_url?: string | null;
  midtrans_client_key?: string | null;
  midtrans_snap_url?: string | null;
  qr_code?: string;
  va_number?: string;
  expires_at: string;
  paid_at?: string;
}

export interface Order {
  id: number;
  user_id: number;
  order_number: string;
  subtotal_amount: number;
  shipping_amount: number;
  service_fee: number;
  discount_amount: number;
  total_amount: number;
  status: OrderStatus;
  user?: User;
  shipping_address?: UserAddress;
  seller_orders?: SellerOrder[];
  payment?: Payment;
  created_at: string;
}
