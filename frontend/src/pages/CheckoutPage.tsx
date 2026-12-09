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
} from 'lucide-react';
import { authApi } from '../api/auth';
import { checkoutApi } from '../api/checkout';
import { vouchersApi, VoucherItem, ValidatedVoucherResult } from '../api/vouchers';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { UserAddress, ShippingServiceOption, CartItem } from '../types';
import { formatRupiah } from '../utils/formatters';
import { Button, Input, Modal, Skeleton, Textarea, useToast, cn } from '../components/ui';

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { cart, fetchCart } = useCartStore();
  const toast = useToast();

  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [newAddress, setNewAddress] = useState({
    receiver_name: '',
    phone_number: '',
    city: 'Jakarta Selatan',
    postal_code: '12950',
    full_address: '',
    is_default: true,
  });

  const [storeRates, setStoreRates] = useState<Record<number, ShippingServiceOption[]>>({});
  const [loadingRates, setLoadingRates] = useState(false);
  const [selectedServices, setSelectedServices] = useState<Record<number, string>>({});
  const [storeNotes, setStoreNotes] = useState<Record<number, string>>({});

  const [availableVouchers, setAvailableVouchers] = useState<VoucherItem[]>([]);
  const [voucherCodeInput, setVoucherCodeInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<ValidatedVoucherResult | null>(null);
  const [applyingVoucher, setApplyingVoucher] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/checkout');
      return;
    }

    async function init() {
      setLoading(true);
      try {
        await fetchCart();
        const [addrRes, vouchRes] = await Promise.all([
          authApi.getAddresses(),
          vouchersApi.getPublicVouchers().catch(() => ({ data: [] as VoucherItem[] })),
        ]);
        const userAddrs = addrRes.data || [];
        setAddresses(userAddrs);
        setAvailableVouchers(vouchRes.data || []);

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
            total_weight: group.totalWeight || 500,
          });
          ratesMap[storeId] = res.data || [];
          if (res.data && res.data.length > 0) {
            const anterinOpt = res.data.find((o) => o.service_code.includes('ANTERIN'));
            serviceDefaults[storeId] = anterinOpt
              ? anterinOpt.service_code
              : res.data[0].service_code;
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

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddress(true);
    try {
      const res = await authApi.createAddress(newAddress);
      const created = res.data;
      setAddresses((prev) => [...prev, created]);
      setSelectedAddressId(created.id);
      setShowAddressForm(false);
      setNewAddress({
        receiver_name: '',
        phone_number: '',
        city: 'Jakarta Selatan',
        postal_code: '12950',
        full_address: '',
        is_default: false,
      });
      toast.success('Alamat pengiriman baru berhasil disimpan.');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan alamat.');
    } finally {
      setSavingAddress(false);
    }
  };

  const calculateSubtotal = () => {
    return items.reduce((sum, item) => {
      const price =
        item.variant?.price || (item as any).price_amount || item.product?.base_price || 0;
      return sum + price * item.quantity;
    }, 0);
  };

  const calculateTotalShipping = () => {
    let total = 0;
    for (const [storeIdStr, rates] of Object.entries(storeRates)) {
      const storeId = Number(storeIdStr);
      const chosenService = selectedServices[storeId];
      const matched = rates.find((r) => r.service_code === chosenService);
      if (matched) {
        total += matched.rate;
      }
    }
    return total;
  };

  const serviceFee = 1000;
  const subtotal = calculateSubtotal();
  const totalShipping = calculateTotalShipping();
  const discountAmount = appliedVoucher?.discount_amount || 0;
  const grandTotal = Math.max(0, subtotal - discountAmount) + totalShipping + serviceFee;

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
      const chosen = storeRates[sId]?.find((r) => r.service_code === selectedServices[sId]);
      const cost = chosen?.rate || 10000;

      return {
        store_id: sId,
        service_code: selectedServices[sId],
        shipping_service_code: selectedServices[sId],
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
      } as any);

      const order = res.data;
      await fetchCart();
      toast.success('Pesanan berhasil dibuat! Silakan selesaikan pembayaran.');

      if (order.payment?.payment_reference) {
        navigate(`/payment/${order.payment.payment_reference}`);
      } else {
        navigate(`/orders/${order.id}`);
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
                          {addr.receiver_name} ({addr.city})
                        </span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />}
                      </div>
                      <p className="text-ink-secondary leading-relaxed line-clamp-2">
                        {addr.full_address}
                      </p>
                      <p className="text-ink-muted mt-1.5">
                        {addr.phone_number} • Kodepos: {addr.postal_code}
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
                      <span className="text-[11px] text-ink-secondary">({group.store?.city})</span>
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
                          const isAnterIn = rateOpt.service_code.includes('ANTERIN');
                          const isChecked = selectedServiceCode === rateOpt.service_code;

                          return (
                            <label
                              key={rateOpt.service_code}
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
                                  value={rateOpt.service_code}
                                  checked={isChecked}
                                  onChange={() =>
                                    setSelectedServices({
                                      ...selectedServices,
                                      [storeId]: rateOpt.service_code,
                                    })
                                  }
                                  className="text-brand-600 focus:ring-brand-500"
                                />
                                <div>
                                  <div className="font-bold text-ink-primary flex items-center gap-1.5">
                                    <span>{rateOpt.service_name}</span>
                                    {isAnterIn && (
                                      <span className="px-1.5 py-0.5 bg-anterin-100 text-anterin-800 text-[10px] font-bold rounded">
                                        AnterIn
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-ink-secondary">
                                    Estimasi: {rateOpt.etd}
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
                <span>Stok otomatis dicadangkan 15 menit secara atomik.</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-anterin-500 shrink-0" />
                <span>Pengiriman didukung resmi oleh kurir AnterIn Express.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add New Address Modal */}
      <Modal
        isOpen={showAddressForm}
        onClose={() => setShowAddressForm(false)}
        title="Tambah Alamat Pengiriman"
        description="Pastikan detail alamat lengkap agar kurir AnterIn mudah menemukan lokasi."
        size="md"
      >
        <form onSubmit={handleCreateAddress} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nama Penerima"
              requiredMark
              required
              value={newAddress.receiver_name}
              onChange={(e) => setNewAddress({ ...newAddress, receiver_name: e.target.value })}
              placeholder="Contoh: Budi Santoso"
            />
            <Input
              label="No. Handphone"
              requiredMark
              required
              value={newAddress.phone_number}
              onChange={(e) => setNewAddress({ ...newAddress, phone_number: e.target.value })}
              placeholder="08123456789"
            />
            <Input
              label="Kota / Kabupaten"
              requiredMark
              required
              value={newAddress.city}
              onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
            />
            <Input
              label="Kode Pos"
              requiredMark
              required
              value={newAddress.postal_code}
              onChange={(e) => setNewAddress({ ...newAddress, postal_code: e.target.value })}
            />
          </div>

          <Textarea
            label="Alamat Lengkap (Jalan, RT/RW, No. Rumah)"
            requiredMark
            required
            rows={3}
            value={newAddress.full_address}
            onChange={(e) => setNewAddress({ ...newAddress, full_address: e.target.value })}
            placeholder="Jl. Sudirman No. 12, Kebayoran Baru..."
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setShowAddressForm(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={savingAddress}>
              Simpan Alamat
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
