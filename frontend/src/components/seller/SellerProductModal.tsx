import React, { useEffect, useState } from 'react';
import { Plus, Trash2, ImageIcon, Layers } from 'lucide-react';
import { Category } from '../../types';
import { sellerApi } from '../../api/seller';
import { Button, Modal, useToast } from '../ui';

interface VariantDraft {
  sku: string;
  variant_name: string;
  price_amount: string;
  compare_at_price_amount: string;
  initial_stock: string;
}

interface SellerProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  categories: Category[];
  editingProduct: any | null;
}

const createEmptyVariant = (index: number): VariantDraft => ({
  sku: `SKU-${Date.now().toString().slice(-5)}-${index + 1}`,
  variant_name: index === 0 ? 'Reguler' : `Varian ${index + 1}`,
  price_amount: '',
  compare_at_price_amount: '',
  initial_stock: '10',
});

export const SellerProductModal: React.FC<SellerProductModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  categories,
  editingProduct,
}) => {
  const toast = useToast();
  const isEdit = !!editingProduct;

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [condition, setCondition] = useState<'new' | 'used'>('new');
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('published');
  const [weightGram, setWeightGram] = useState('500');
  const [primaryImage, setPrimaryImage] = useState('');
  const [description, setDescription] = useState('');
  const [variants, setVariants] = useState<VariantDraft[]>([createEmptyVariant(0)]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (editingProduct) {
      setName(editingProduct.name || '');
      setCategoryId(String(editingProduct.category_id || categories[0]?.id || ''));
      setCondition(editingProduct.condition === 'used' ? 'used' : 'new');
      setStatus(
        editingProduct.status === 'draft' || editingProduct.status === 'archived'
          ? editingProduct.status
          : 'published'
      );
      setWeightGram(String(editingProduct.weight_gram || 500));
      setPrimaryImage(editingProduct.primary_image || editingProduct.images?.[0]?.file_path || '');
      setDescription(editingProduct.description || '');
      setVariants([createEmptyVariant(0)]);
    } else {
      setName('');
      setCategoryId(String(categories[0]?.id || ''));
      setCondition('new');
      setStatus('published');
      setWeightGram('500');
      setPrimaryImage('');
      setDescription('');
      setVariants([createEmptyVariant(0)]);
    }
  }, [isOpen, editingProduct, categories]);

  const handleVariantChange = (idx: number, field: keyof VariantDraft, value: string) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v)));
  };

  const handleAddVariant = () => {
    setVariants((prev) => [...prev, createEmptyVariant(prev.length)]);
  };

  const handleRemoveVariant = (idx: number) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      toast.error('Pilih kategori produk terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEdit) {
        await sellerApi.updateProduct(editingProduct.id, {
          category_id: Number(categoryId),
          name: name.trim(),
          description: description.trim() || undefined,
          condition,
          status,
          weight_gram: Math.max(1, Number(weightGram) || 1),
          primary_image: primaryImage.trim(),
        });
        toast.success('Perubahan produk berhasil disimpan.');
      } else {
        const parsedVariants = variants.map((v) => ({
          sku: v.sku.trim(),
          variant_name: v.variant_name.trim(),
          price_amount: Math.max(0, Number(v.price_amount) || 0),
          compare_at_price_amount: v.compare_at_price_amount
            ? Math.max(0, Number(v.compare_at_price_amount))
            : null,
          initial_stock: Math.max(0, Number(v.initial_stock) || 0),
        }));

        await sellerApi.createProduct({
          category_id: Number(categoryId),
          name: name.trim(),
          description: description.trim() || undefined,
          condition,
          weight_gram: Math.max(1, Number(weightGram) || 1),
          primary_image: primaryImage.trim() || undefined,
          variants: parsedVariants,
        });
        toast.success('Produk baru berhasil ditambahkan dan dipublikasikan!');
      }

      await onSaved();
      onClose();
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      const firstError = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      toast.error(String(firstError || err.response?.data?.message || 'Gagal menyimpan produk.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={isEdit ? 'Edit Produk Toko' : 'Tambah Produk Baru'}
      description={
        isEdit
          ? 'Perbarui informasi produk, status publikasi, dan foto utama.'
          : 'Lengkapi detail produk, varian harga, dan stok awal untuk mulai berjualan.'
      }
    >
      <form id="seller-product-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Nama Produk <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Keyboard Mechanical Wireless 75%"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Kategori <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">Kondisi</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value === 'used' ? 'used' : 'new')}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              >
                <option value="new">Baru</option>
                <option value="used">Bekas</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Berat (gram) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min={1}
                value={weightGram}
                onChange={(e) => setWeightGram(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              />
            </div>
          </div>

          {isEdit && (
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Status Publikasi
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(
                    e.target.value === 'draft' || e.target.value === 'archived'
                      ? e.target.value
                      : 'published'
                  )
                }
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              >
                <option value="published">Published (Tampil di Katalog)</option>
                <option value="draft">Draft (Disembunyikan)</option>
                <option value="archived">Archived (Diarsipkan)</option>
              </select>
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              URL Foto Produk Utama
            </label>
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <ImageIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={primaryImage}
                  onChange={(e) => setPrimaryImage(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                />
              </div>
              {primaryImage && (
                <img
                  src={primaryImage}
                  alt="Preview"
                  className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              )}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Deskripsi Produk
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Spesifikasi, bahan, garansi, dan kelengkapan produk..."
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
            />
          </div>
        </div>

        {!isEdit && (
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-ink-primary">
                <Layers className="w-4 h-4 text-brand-600" />
                <span>Varian, Harga &amp; Stok Awal</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddVariant}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Tambah Varian
              </Button>
            </div>

            <div className="space-y-3">
              {variants.map((variant, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-ink-secondary">
                      Varian #{idx + 1}
                    </span>
                    {variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveVariant(idx)}
                        className="text-rose-600 hover:text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        Nama Varian <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={variant.variant_name}
                        onChange={(e) => handleVariantChange(idx, 'variant_name', e.target.value)}
                        placeholder="Mis: Hitam / 128GB"
                        className="w-full p-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        SKU Unik <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={variant.sku}
                        onChange={(e) => handleVariantChange(idx, 'sku', e.target.value)}
                        className="w-full p-2 text-xs font-mono rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        Harga Jual (Rp) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={variant.price_amount}
                        onChange={(e) => handleVariantChange(idx, 'price_amount', e.target.value)}
                        placeholder="150000"
                        className="w-full p-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        Harga Coret (Opsional)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={variant.compare_at_price_amount}
                        onChange={(e) =>
                          handleVariantChange(idx, 'compare_at_price_amount', e.target.value)
                        }
                        placeholder="200000"
                        className="w-full p-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        Stok Awal
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={variant.initial_stock}
                        onChange={(e) => handleVariantChange(idx, 'initial_stock', e.target.value)}
                        className="w-full p-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
            {isEdit ? 'Simpan Perubahan' : 'Terbitkan Produk'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
