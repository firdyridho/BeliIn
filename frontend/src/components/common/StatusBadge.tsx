import React from 'react';
import { OrderStatus, SellerOrderStatus, PaymentStatus, ShipmentStatus } from '../../types';
import { cn } from '../ui/cn';

interface StatusBadgeProps {
  type: 'order' | 'seller_order' | 'payment' | 'shipment';
  status: OrderStatus | SellerOrderStatus | PaymentStatus | ShipmentStatus | string;
  size?: 'sm' | 'md';
  className?: string;
}

interface BadgeStyle {
  label: string;
  colorClasses: string;
  dotClass: string;
}

const DEFAULT_BADGE_STYLE: BadgeStyle = {
  label: '',
  colorClasses: 'bg-slate-100 text-slate-700 border-slate-200',
  dotClass: 'bg-slate-500',
};

const STATUS_MAP: Record<StatusBadgeProps['type'], Record<string, BadgeStyle>> = {
  order: {
    pending: {
      label: 'Menunggu Pembayaran',
      colorClasses: 'bg-amber-50 text-amber-800 border-amber-200/80',
      dotClass: 'bg-amber-500',
    },
    pending_payment: {
      label: 'Menunggu Pembayaran',
      colorClasses: 'bg-amber-50 text-amber-800 border-amber-200/80',
      dotClass: 'bg-amber-500',
    },
    paid: {
      label: 'Dibayar',
      colorClasses: 'bg-brand-50 text-brand-700 border-brand-200/80',
      dotClass: 'bg-brand-600',
    },
    processing: {
      label: 'Diproses',
      colorClasses: 'bg-secondary-50 text-secondary-700 border-secondary-200/80',
      dotClass: 'bg-secondary-600',
    },
    partially_fulfilled: {
      label: 'Sebagian Diproses',
      colorClasses: 'bg-secondary-50 text-secondary-700 border-secondary-200/80',
      dotClass: 'bg-secondary-600',
    },
    shipped: {
      label: 'Dikirim',
      colorClasses: 'bg-anterin-50 text-anterin-700 border-anterin-200/80',
      dotClass: 'bg-anterin-500',
    },
    delivered: {
      label: 'Selesai',
      colorClasses: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      dotClass: 'bg-emerald-500',
    },
    completed: {
      label: 'Selesai',
      colorClasses: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      dotClass: 'bg-emerald-500',
    },
    cancelled: {
      label: 'Dibatalkan',
      colorClasses: 'bg-rose-50 text-rose-700 border-rose-200/80',
      dotClass: 'bg-rose-500',
    },
    refunded: {
      label: 'Dana Dikembalikan',
      colorClasses: 'bg-slate-100 text-slate-700 border-slate-200',
      dotClass: 'bg-slate-500',
    },
  },
  seller_order: {
    pending: {
      label: 'Menunggu Konfirmasi',
      colorClasses: 'bg-amber-50 text-amber-800 border-amber-200/80',
      dotClass: 'bg-amber-500',
    },
    awaiting_payment: {
      label: 'Menunggu Pembayaran',
      colorClasses: 'bg-amber-50 text-amber-800 border-amber-200/80',
      dotClass: 'bg-amber-500',
    },
    new: {
      label: 'Pesanan Baru',
      colorClasses: 'bg-brand-50 text-brand-700 border-brand-200/80',
      dotClass: 'bg-brand-600',
    },
    accepted: {
      label: 'Diterima Toko',
      colorClasses: 'bg-brand-50 text-brand-700 border-brand-200/80',
      dotClass: 'bg-brand-600',
    },
    processing: {
      label: 'Sedang Dikemas',
      colorClasses: 'bg-secondary-50 text-secondary-700 border-secondary-200/80',
      dotClass: 'bg-secondary-600',
    },
    ready_to_ship: {
      label: 'Siap Dikirim',
      colorClasses: 'bg-secondary-50 text-secondary-700 border-secondary-200/80',
      dotClass: 'bg-secondary-600',
    },
    shipped: {
      label: 'Diserahkan ke Kurir',
      colorClasses: 'bg-anterin-50 text-anterin-700 border-anterin-200/80',
      dotClass: 'bg-anterin-500',
    },
    delivered: {
      label: 'Tiba di Tujuan',
      colorClasses: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      dotClass: 'bg-emerald-500',
    },
    completed: {
      label: 'Selesai',
      colorClasses: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      dotClass: 'bg-emerald-500',
    },
    cancelled: {
      label: 'Dibatalkan',
      colorClasses: 'bg-rose-50 text-rose-700 border-rose-200/80',
      dotClass: 'bg-rose-500',
    },
    refunded: {
      label: 'Dana Dikembalikan',
      colorClasses: 'bg-slate-100 text-slate-700 border-slate-200',
      dotClass: 'bg-slate-500',
    },
  },
  payment: {
    pending: {
      label: 'Belum Dibayar',
      colorClasses: 'bg-amber-50 text-amber-800 border-amber-200/80',
      dotClass: 'bg-amber-500',
    },
    settled: {
      label: 'Lunas',
      colorClasses: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      dotClass: 'bg-emerald-500',
    },
    paid: {
      label: 'Lunas',
      colorClasses: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      dotClass: 'bg-emerald-500',
    },
    expired: {
      label: 'Kedaluwarsa',
      colorClasses: 'bg-slate-100 text-slate-600 border-slate-200',
      dotClass: 'bg-slate-400',
    },
    failed: {
      label: 'Gagal',
      colorClasses: 'bg-rose-50 text-rose-700 border-rose-200/80',
      dotClass: 'bg-rose-500',
    },
    refunded: {
      label: 'Dikembalikan',
      colorClasses: 'bg-slate-100 text-slate-700 border-slate-200',
      dotClass: 'bg-slate-500',
    },
  },
  shipment: {
    pending: {
      label: 'Menunggu Pickup',
      colorClasses: 'bg-amber-50 text-amber-800 border-amber-200/80',
      dotClass: 'bg-amber-500',
    },
    awaiting_pickup: {
      label: 'Menunggu Pickup',
      colorClasses: 'bg-amber-50 text-amber-800 border-amber-200/80',
      dotClass: 'bg-amber-500',
    },
    picked_up: {
      label: 'Kurir Telah Pickup',
      colorClasses: 'bg-brand-50 text-brand-700 border-brand-200/80',
      dotClass: 'bg-brand-600',
    },
    in_transit: {
      label: 'Dalam Pengiriman AnterIn',
      colorClasses: 'bg-anterin-50 text-anterin-700 border-anterin-200/80',
      dotClass: 'bg-anterin-500',
    },
    out_for_delivery: {
      label: 'Kurir Mengantar ke Lokasi',
      colorClasses: 'bg-secondary-50 text-secondary-700 border-secondary-200/80',
      dotClass: 'bg-secondary-600',
    },
    delivered: {
      label: 'Terkirim',
      colorClasses: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      dotClass: 'bg-emerald-500',
    },
    failed: {
      label: 'Gagal Kirim',
      colorClasses: 'bg-rose-50 text-rose-700 border-rose-200/80',
      dotClass: 'bg-rose-500',
    },
  },
};

/**
 * Displays a semantic status pill for orders, seller orders, payments, and shipments.
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({
  type,
  status,
  size = 'sm',
  className,
}) => {
  const mapped = STATUS_MAP[type]?.[status] ?? {
    ...DEFAULT_BADGE_STYLE,
    label: status,
  };

  const sizeClasses =
    size === 'sm'
      ? 'px-2.5 py-0.5 text-[11px] font-semibold'
      : 'px-3 py-1 text-xs font-semibold';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border whitespace-nowrap tracking-tight',
        sizeClasses,
        mapped.colorClasses,
        className
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', mapped.dotClass)} />
      {mapped.label}
    </span>
  );
};
