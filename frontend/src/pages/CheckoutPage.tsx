import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  MapPin,
  Truck,
  ShieldCheck,
  Plus,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Store,
  Ticket,
  X,
  Wallet,
  QrCode,
  Building2,
  CreditCard,
  Banknote,
} from 'lucide-react';
import { authApi } from '../api/auth';
import { checkoutApi } from '../api/checkout';
import { vouchersApi, VoucherItem, ValidatedVoucherResult } from '../api/vouchers';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { UserAddress, ShippingServiceOption, CartItem, CheckoutFeePolicy } from '../types';
import { formatRupiah } from '../utils/formatters';
import { AddressFormModal } from '../components/common/AddressFormModal';
import { Button, Skeleton, useToast, cn } from '../components/ui';

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();
  const { cart, fetchCart } = useCartStore();
  const toast = useToast();

  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);

  const [storeRates, setStoreRates] = useState<Record<number, ShippingServiceOption[]>>({});
  const [loadingRates, setLoadingRates] = useState(false);
  const [selectedServices, setSelectedServices] = useState<Record<number, string>>({});
  const [storeNotes, setStoreNotes] = useState<Record<number, string>>({});
  const [paymentMethod, setPaymentMethod] = useState<
    'cod' | 'midtrans_qris' | 'midtrans_va' | 'midtrans_ewallet' | 'midtrans_card'
  >('midtrans_qris');

  const [availableVouchers, setAvailableVouchers] = useState<VoucherItem[]>([]);
  const [voucherCodeInput, setVoucherCodeInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<ValidatedVoucherResult | null>(null);
  const [applyingVoucher, setApplyingVoucher] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feePolicy, setFeePolicy] = useState<CheckoutFeePolicy>({
    commission_mode: 'global',
    buyer_service_fee_type: 'flat',
    buyer_service_fee_value: 1000,
    buyer_service_fee_max: null,
    reservation_ttl_minutes: 15,
  });

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/checkout');
      return;
    }

    async function init() {
      setLoading(true);
      try {
        await fetchCart();
        const [addrRes, vouchRes, feeRes] = await Promise.all([
          authApi.getAddresses(),
          vouchersApi.getPublicVouchers().catch(() => ({ data: [] as VoucherItem[] })),
          checkoutApi.getFeePolicy().catch(() => null),
        ]);
        const userAddrs = addrRes.data || [];
        setAddresses(userAddrs);
        setAvailableVouchers(vouchRes.data || []);
        if (feeRes?.data) {
          setFeePolicy(feeRes.data);
        }

        const defaultAddr = userAddrs.find((a) => a.is_default) || userAddrs[0];
        if (defaultAddr) {
          setSelectedAddressId(defaultAddr.id);
        } else {
          setShowAddressForm(true);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [isAuthenticated, navigate, fetchCart]);

  const items = cart?.items || [];

  const storeGroups = items.reduce((acc, item) => {
    const store = item.product?.store;
    const storeId = store?.id || (item as any).store_id || 0;
    if (!acc[storeId]) {
      acc[storeId] = {
        store: store || { id: storeId, name: (item as any).store_name || 'Toko', city: 'Indonesia' },
        items: [],
        totalWeight: 0,
      };
    }
    acc[storeId].items.push(item);
    const weight = (item.variant?.weight_grams || 250) * item.quantity;
    acc[storeId].totalWeight += weight;
    return acc;
  }, {} as Record<number, { store: any; items: CartItem[]; totalWeight: number }>);

  useEffect(() => {
    async function loadRatesForStores() {
      const activeAddr = addresses.find((a) => a.id === selectedAddressId);
      const destinationCity = activeAddr?.city || 'Jakarta Selatan';

      setLoadingRates(true);
      const ratesMap: Record<number, ShippingServiceOption[]> = {};
      const serviceDefaults: Record<number, string> = {};

      for (const [storeIdStr, group] of Object.entries(storeGroups)) {
        const storeId = Number(storeIdStr);
        try {
          const res = await checkoutApi.getRates({
            store_id: storeId,
            destination_city: destinationCity,
            destination_lat: activeAddr?.latitude ?? undefined,
            destination_lng: activeAddr?.longitude ?? undefined,
            total_weight: group.totalWeight || 500,
          });
          ratesMap[storeId] = res.data || [];
          if (res.data && res.data.length > 0) {
            const anterinOpt = res.data.find(
              (o) =>
                (o.provider_code === 'anterin' && o.service_code === 'reg') ||
                o.provider_name?.toLowerCase().includes('anterin')
            );
            const picked = anterinOpt || res.data[0];
            serviceDefaults[storeId] =
              picked.rate_key || `${picked.provider_code || 'anterin'}:${picked.service_code}`;
          }
        } catch (err) {
          console.error(`Failed to get rates for store ${storeId}`, err);
        }
      }

      setStoreRates(ratesMap);
      setSelectedServices((prev) => ({ ...serviceDefaults, ...prev }));
      setLoadingRates(false);
    }

    if (Object.keys(storeGroups).length > 0 && selectedAddressId) {
      loadRatesForStores();
    }
  }, [selectedAddressId, items.length]);

  const calculateSubtotal = () => {
    return items.reduce((sum, item) => {
      const price =
        item.variant?.price || (item as any).price_amount || item.product?.base_price || 0;
      return sum + price * item.quantity;
    }, 0);
  };

  const getOptionKey = (opt: ShippingServiceOption) =>
    opt.rate_key || `${opt.provider_code || opt.provider_name || 'anterin'}:${opt.service_code}`;

  const calculateTotalShipping = () => {
    let total = 0;
    for (const [storeIdStr, rates] of Object.entries(storeRates)) {
      const storeId = Number(storeIdStr);
      const chosenKey = selectedServices[storeId];
      const matched = rates.find((r) => getOptionKey(r) === chosenKey);
      if (matched) {
        total += matched.rate;
      }
    }
    return total;
  };

  const subtotal = calculateSubtotal();
  const totalShipping = calculateTotalShipping();
  const discountAmount = appliedVoucher?.discount_amount || 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const serviceFee = (() => {
    if (feePolicy.buyer_service_fee_value <= 0) return 0;
    let computed =
      feePolicy.buyer_service_fee_type === 'percent'
        ? Math.round((discountedSubtotal * feePolicy.buyer_service_fee_value) / 10000)
        : feePolicy.buyer_service_fee_value;
    if (
      feePolicy.buyer_service_fee_type === 'percent' &&
      feePolicy.buyer_service_fee_max &&
      feePolicy.buyer_service_fee_max > 0
    ) {
      computed = Math.min(computed, feePolicy.buyer_service_fee_max);
    }
    return Math.max(0, computed);
  })();
  const grandTotal = discountedSubtotal + totalShipping + serviceFee;

  const handleApplyVoucher = async (codeOverride?: string) => {
    const code = (codeOverride ?? voucherCodeInput).trim().toUpperCase();
    if (!code) return;
    setApplyingVoucher(true);
    try {
      const res = await vouchersApi.validateCode(code, subtotal);
      setAppliedVoucher(res.data);
      setVoucherCodeInput(res.data.code);
      toast.success(`Voucher ${res.data.code} diterapkan! Hemat ${formatRupiah(res.data.discount_amount)}.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Voucher tidak valid atau belum memenuhi syarat.');
    } finally {
      setApplyingVoucher(false);
    }
  };

  const handleProcessCheckout = async () => {
    if (!selectedAddressId) {
      setErrorMsg('Silakan pilih alamat pengiriman terlebih dahulu.');
      toast.warning('Pilih alamat pengiriman terlebih dahulu.');
      return;
    }

    for (const storeId of Object.keys(storeGroups)) {
      if (!selectedServices[Number(storeId)]) {
        setErrorMsg('Silakan pilih opsi kurir pengiriman untuk setiap toko.');
        toast.warning('Pilih jasa pengiriman untuk setiap toko.');
        return;
      }
    }

    setSubmitting(true);
    setErrorMsg(null);

    const storesPayload = Object.keys(storeGroups).map((storeIdStr) => {
      const sId = Number(storeIdStr);
      const chosen = storeRates[sId]?.find((r) => getOptionKey(r) === selectedServices[sId]);
      const cost = chosen?.rate || 10000;
      const serviceCode = chosen?.service_code || 'reg';

      return {
        store_id: sId,
        service_code: serviceCode,
        shipping_service_code: serviceCode,
        rate: cost,
        shipping_amount: cost,
        buyer_notes: storeNotes[sId] || '',
      };
    });

    try {
      const res = await checkoutApi.processCheckout({
        shipping_address_id: selectedAddressId,
        stores: storesPayload,
        voucher_code: appliedVoucher?.code || undefined,
        payment_method: paymentMethod,
      } as any);

      const order = res.data;
      await fetchCart();

      if (paymentMethod === 'cod') {
        toast.success('Pesanan COD berhasil dibuat! Penjual segera mengemas paket Anda.');
        navigate(`/orders/${order.id}`);
      } else {
        toast.success('Pesanan berhasil dibuat! Silakan selesaikan pembayaran.');
        if (order.payment?.payment_reference) {
          navigate(`/payment/${order.payment.payment_reference}`);
        } else {
          navigate(`/orders/${order.id}`);
        }
      }
    } catch (err: any) {
      const msg =
        err.response?.data?.message || 'Gagal memproses checkout. Silakan periksa stok produk.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto py-8 space-y-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <Skeleton className="lg:col-span-8 h-72 rounded-2xl" />
          <Skeleton className="lg:col-span-4 h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto py-16 px-4 text-center">
        <h2 className="text-lg font-bold text-ink-primary">Tidak ada produk untuk dicheckout</h2>
        <Link to="/cart" className="mt-4 inline-block text-xs font-bold text-brand-600 underline">
          Kembali ke Keranjang
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-4 sm:py-6 space-y-6 pb-20">
      {/* Header + 3-Step Checkout Stepper */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
          Checkout Pesanan
        </h1>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <Link to="/cart" className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            1. Keranjang
          </Link>
          <span className="text-slate-300">&rarr;</span>
          <span className="px-3 py-1.5 rounded-full bg-brand-600 text-white shadow-2xs">
            2. Pengiriman &amp; Kurir
          </span>
          <span className="text-slate-300">&rarr;</span>
          <span className="px-3 py-1.5 rounded-full bg-slate-100 text-ink-secondary">
            3. Pembayaran
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Shipping Address Section */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-brand-600" />
                <h3 className="text-sm font-bold text-ink-primary">Alamat Pengiriman</h3>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => setShowAddressForm(true)}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Alamat Baru
              </Button>
            </div>

            {addresses.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between gap-3">
                <span>Kamu belum memiliki alamat pengiriman tersimpan.</span>
                <Button size="xs" variant="primary" onClick={() => setShowAddressForm(true)}>
                  Tambah Alamat
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((addr) => {
                  const isSelected = selectedAddressId === addr.id;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={cn(
                        'p-4 rounded-xl border text-xs text-left transition-all',
                        isSelected
                          ? 'border-brand-600 bg-brand-50/50 ring-2 ring-brand-500/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      )}
                    >
                      <div className="flex items-center justify-between font-bold text-ink-primary mb-1">
                        <span>
                          {addr.recipient_name || addr.receiver_name} ({addr.city})
                        </span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />}
                      </div>
                      <p className="text-ink-secondary leading-relaxed line-clamp-2">
                        {addr.address_line || addr.full_address}
                      </p>
                      <p className="text-ink-muted mt-1">
                        {[addr.village, addr.district, addr.city, addr.province, addr.postal_code]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                      <p className="text-ink-muted mt-0.5 flex items-center justify-between gap-2">
                        <span>{addr.phone || addr.phone_number}</span>
                        {addr.latitude !== null &&
                          addr.latitude !== undefined &&
                          addr.longitude !== null &&
                          addr.longitude !== undefined && (
                            <span className="text-[10px] font-mono text-emerald-700">
                              Pin Peta Aktif
                            </span>
                          )}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Per-Store Delivery & Items Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-ink-primary">Pesanan per Toko</h3>

            {Object.entries(storeGroups).map(([storeIdStr, group]) => {
              const storeId = Number(storeIdStr);
              const rates = storeRates[storeId] || [];
              const selectedServiceCode = selectedServices[storeId];

              return (
                <div
                  key={storeId}
                  className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-card space-y-4 p-5"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Store className="w-4 h-4 text-brand-600" />
                      <span className="text-xs font-bold text-ink-primary">{group.store?.name}</span>
                      <span className="text-[11px] text-ink-secondary">
                        ({rates[0]?.origin_city || group.store?.city || 'Indonesia'})
                      </span>
                    </div>
                    <span className="text-xs text-ink-secondary">
                      Berat Total: <strong className="text-ink-primary">{group.totalWeight}g</strong>
                    </span>
                  </div>

                  {/* Items in this store */}
                  <div className="space-y-2.5">
                    {group.items.map((it) => {
                      const pName = (it as any).product_name || it.product?.name;
                      const vName = (it as any).variant_name || it.variant?.name;
                      const price = it.variant?.price || (it as any).price_amount || 0;
                      return (
                        <div key={it.id} className="flex items-center justify-between text-xs gap-2">
                          <span className="text-ink-primary">
                            {pName} {vName ? `(${vName})` : ''} × {it.quantity}
                          </span>
                          <span className="font-bold text-ink-primary shrink-0">
                            {formatRupiah(price * it.quantity)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Shipping Method Selector */}
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <label className="text-xs font-bold text-ink-primary flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-anterin-500" />
                      Pilih Jasa Pengiriman:
                    </label>

                    {loadingRates && rates.length === 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <Skeleton className="h-14 rounded-xl" />
                        <Skeleton className="h-14 rounded-xl" />
                      </div>
                    ) : rates.length === 0 ? (
                      <div className="text-xs text-ink-secondary py-2">
                        Memuat opsi ongkos kirim...
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {rates.map((rateOpt) => {
                          const optionKey = getOptionKey(rateOpt);
                          const isAnterIn =
                            rateOpt.provider_code === 'anterin' ||
                            rateOpt.provider_name?.toLowerCase().includes('anterin');
                          const isChecked = selectedServiceCode === optionKey;
                          const cleanServiceName = rateOpt.service_name.replace(/\s*\([^)]*\)\s*$/, '');

                          return (
                            <label
                              key={optionKey}
                              className={cn(
                                'p-3.5 rounded-xl border text-xs cursor-pointer flex items-center justify-between transition-all',
                                isChecked
                                  ? 'border-brand-600 bg-brand-50/40 ring-1 ring-brand-500'
                                  : 'border-slate-200 hover:border-slate-300'
                              )}
                            >
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="radio"
                                  name={`shipping-${storeId}`}
                                  value={optionKey}
                                  checked={isChecked}
                                  onChange={() =>
                                    setSelectedServices({
                                      ...selectedServices,
                                      [storeId]: optionKey,
                                    })
                                  }
                                  className="text-brand-600 focus:ring-brand-500"
                                />
                                <div>
                                  <div className="font-bold text-ink-primary flex items-center gap-1.5">
                                    <span>{cleanServiceName}</span>
                                    {isAnterIn && (
                                      <span className="px-1.5 py-0.5 bg-anterin-100 text-anterin-800 text-[10px] font-bold rounded">
                                        AnterIn
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-ink-secondary">
                                    Estimasi tiba: <strong className="text-ink-primary">{rateOpt.etd}</strong>
                                    {rateOpt.distance_km !== undefined ? ` • ${rateOpt.distance_km} km` : ''}
                                  </span>
                                </div>
                              </div>
                              <span className="font-extrabold text-brand-700">
                                {formatRupiah(rateOpt.rate)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Notes */}
                  <div className="pt-1">
                    <input
                      type="text"
                      placeholder="Catatan untuk penjual toko ini (opsional)..."
                      value={storeNotes[storeId] || ''}
                      onChange={(e) => setStoreNotes({ ...storeNotes, [storeId]: e.target.value })}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Shopee-Style Payment Method Selector */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-brand-600" />
                <div>
                  <h2 className="text-sm font-bold text-ink-primary">Metode Pembayaran</h2>
                  <p className="text-[11px] text-ink-secondary">
                    Pilih Bayar di Tempat (COD) atau metode pembayaran online Midtrans
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 text-[10px] font-bold">
                Aman &amp; Terverifikasi
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  id: 'midtrans_qris' as const,
                  title: 'QRIS Instan (Midtrans)',
                  desc: 'GoPay, OVO, DANA, ShopeePay & semua Mobile Banking',
                  badge: 'Instan',
                  icon: QrCode,
                },
                {
                  id: 'midtrans_va' as const,
                  title: 'Transfer Bank / Virtual Account',
                  desc: 'BCA, BNI, BRI, Mandiri, Permata via Midtrans',
                  badge: 'Otomatis',
                  icon: Building2,
                },
                {
                  id: 'midtrans_ewallet' as const,
                  title: 'E-Wallet (GoPay / ShopeePay / DANA)',
                  desc: 'Hubungkan langsung ke aplikasi dompet digital',
                  badge: 'Midtrans',
                  icon: Wallet,
                },
                {
                  id: 'midtrans_card' as const,
                  title: 'Kartu Kredit / Debit',
                  desc: 'Visa, Mastercard, JCB via Midtrans 3DS',
                  badge: 'Midtrans',
                  icon: CreditCard,
                },
                {
                  id: 'cod' as const,
                  title: 'COD (Bayar di Tempat)',
                  desc: 'Bayar tunai langsung ke kurir AnterIn saat paket tiba',
                  badge: 'Bayar di Kurir',
                  icon: Banknote,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={cn(
                      'p-3.5 rounded-xl border text-left transition-all flex items-start gap-3',
                      active
                        ? 'border-brand-600 bg-brand-50/50 ring-1 ring-brand-500'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    )}
                  >
                    <div
                      className={cn(
                        'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                        active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-ink-primary truncate">
                          {opt.title}
                        </span>
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0',
                            opt.id === 'cod'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-brand-100 text-brand-700'
                          )}
                        >
                          {opt.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary mt-0.5 leading-snug">
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column (4 cols): Order Summary */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-card space-y-4 sticky top-28">
            <h3 className="text-sm font-bold text-ink-primary pb-3 border-b border-slate-100">
              Ringkasan Pembayaran
            </h3>

            {/* Voucher Promo Box */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-ink-primary">
                <Ticket className="w-3.5 h-3.5 text-brand-600" />
                <span>Voucher Promo BeliIn</span>
              </div>
              {appliedVoucher ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                  <div>
                    <span className="font-mono font-bold text-emerald-800">{appliedVoucher.code}</span>
                    <span className="text-[11px] text-emerald-700 block">
                      Hemat {formatRupiah(appliedVoucher.discount_amount)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedVoucher(null);
                      setVoucherCodeInput('');
                    }}
                    aria-label="Hapus voucher"
                    className="p-1 text-emerald-700 hover:text-rose-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={voucherCodeInput}
                      onChange={(e) => setVoucherCodeInput(e.target.value.toUpperCase())}
                      placeholder="Masukkan kode promo"
                      className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-brand-600 uppercase font-mono"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      isLoading={applyingVoucher}
                      onClick={() => handleApplyVoucher()}
                    >
                      Pakai
                    </Button>
                  </div>
                  {availableVouchers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {availableVouchers.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleApplyVoucher(v.code)}
                          className="px-2 py-1 rounded-md bg-white border border-brand-200 text-[10px] font-bold text-brand-700 hover:bg-brand-50 transition-colors"
                          title={v.title}
                        >
                          {v.code}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="space-y-3 text-xs text-ink-secondary">
              <div className="flex items-center justify-between">
                <span>Subtotal Produk</span>
                <span className="font-semibold text-ink-primary">{formatRupiah(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex items-center justify-between text-emerald-700">
                  <span>Diskon Voucher ({appliedVoucher?.code})</span>
                  <span className="font-bold">-{formatRupiah(discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span>Total Ongkos Kirim</span>
                <span className="font-semibold text-ink-primary">{formatRupiah(totalShipping)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Biaya Layanan Platform</span>
                <span className="font-semibold text-ink-primary">{formatRupiah(serviceFee)}</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-ink-primary">Total Tagihan</span>
              <span className="text-xl font-black text-brand-700">{formatRupiah(grandTotal)}</span>
            </div>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              isLoading={submitting}
              loadingText="Memproses Reservasi Stok..."
              disabled={!selectedAddressId}
              onClick={handleProcessCheckout}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Bayar Sekarang
            </Button>

            <div className="pt-2 space-y-2 text-[11px] text-ink-secondary">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Stok otomatis dicadangkan {feePolicy.reservation_ttl_minutes} menit secara atomik.
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-anterin-500 shrink-0" />
                <span>Pengiriman didukung resmi oleh kurir AnterIn Express.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add New Address Modal with Interactive Map & Auto-Fill */}
      <AddressFormModal
        isOpen={showAddressForm}
        onClose={() => setShowAddressForm(false)}
        defaultRecipientName={user?.name || ''}
        defaultPhone={user?.phone || ''}
        onSaved={(created) => {
          setAddresses((prev) => [...prev, created]);
          setSelectedAddressId(created.id);
        }}
      />
    </div>
  );
};
