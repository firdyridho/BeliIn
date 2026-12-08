import React, { useEffect, useState } from 'react';
import { PackagePlus } from 'lucide-react';
import { SellerInventoryItem } from '../../types';
import { sellerApi } from '../../api/seller';
import { Button, Modal, useToast } from '../ui';

interface SellerStockModalProps {
  item: SellerInventoryItem | null;
  onClose: () => void;
  onAdjusted: () => Promise<void> | void;
}

export const SellerStockModal: React.FC<SellerStockModalProps> = ({
  item,
  onClose,
  onAdjusted,
}) => {
  const toast = useToast();
  const [delta, setDelta] = useState<string>('10');
  const [reason, setReason] = useState<string>('Restock barang masuk');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (item) {
      setDelta('10');
      setReason('Restock barang masuk');
    }
  }, [item]);

  if (!item) return null;

  const parsedDelta = Number(delta) || 0;
  const projectedStock = item.available_quantity + parsedDelta;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedDelta === 0) {
      toast.error('Perubahan stok tidak boleh 0.');
      return;
    }
    if (projectedStock < 0) {
      toast.error('Stok tersedia akhir tidak boleh kurang dari 0.');
      return;
    }

    setSubmitting(true);
    try {
      await sellerApi.adjustInventory({
        variant_id: item.product_variant_id,
        quantity_delta: parsedDelta,
        reason: reason.trim() || 'Penyesuaian stok manual',
      });
      toast.success('Stok varian berhasil diperbarui.');
      await onAdjusted();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyesuaikan stok.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={!!item}
      onClose={onClose}
      size="sm"
      title="Sesuaikan Stok Varian"
      description={`${item.product_name || 'Produk'} — ${item.variant_name || 'Varian'} (${item.sku})`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
          <div>
            <span className="text-ink-secondary block">Stok Tersedia Saat Ini</span>
            <strong className="text-lg font-extrabold text-ink-primary">
              {item.available_quantity}
            </strong>
          </div>
          <div className="text-right">
            <span className="text-ink-secondary block">Proyeksi Akhir</span>
            <strong
              className={`text-lg font-extrabold ${
                projectedStock < 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {projectedStock}
            </strong>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-ink-primary block mb-1.5">
            Tambah / Kurangi Stok (Delta)
          </label>
          <div className="flex items-center gap-2 mb-2">
            {[-5, -1, 5, 10, 25].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDelta(String(preset))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-brand-50 hover:border-brand-300 text-[11px] font-bold text-ink-primary transition-colors"
              >
                {preset > 0 ? `+${preset}` : preset}
              </button>
            ))}
          </div>
          <input
            type="number"
            required
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
            placeholder="Contoh: 10 atau -2"
            className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
          />
          <p className="text-[11px] text-ink-secondary mt-1">
            Gunakan angka positif untuk menambah stok, atau negatif (mis. -2) untuk mengurangi.
          </p>
        </div>

        <div>
          <label className="text-xs font-semibold text-ink-primary block mb-1">
            Alasan Penyesuaian <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Contoh: Restock gudang / Stock opname"
            className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={submitting}
            leftIcon={<PackagePlus className="w-4 h-4" />}
          >
            Simpan Stok
          </Button>
        </div>
      </form>
    </Modal>
  );
};
