import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Upload, ImagePlus, Loader2, X, Layers, Link2 } from 'lucide-react';
import { Category } from '../../types';
import { sellerApi } from '../../api/seller';
import { compressImageIfNeeded, resolveMediaUrl } from '../../utils/media';
import { Button, Modal, useToast, cn } from '../ui';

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

const MAX_IMAGES = 5;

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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isEdit = !!editingProduct;

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [condition, setCondition] = useState<'new' | 'used'>('new');
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('published');
  const [weightGram, setWeightGram] = useState('500');
  const [images, setImages] = useState<string[]>([]);
  const [showUrlFallback, setShowUrlFallback] = useState(false);
  const [manualUrl, setManualUrl] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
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

      const existingImages: string[] = Array.isArray(editingProduct.images)
        ? editingProduct.images.map((img: any) => img.file_path || img.image_url).filter(Boolean)
        : [];
      if (existingImages.length === 0 && editingProduct.primary_image) {
        existingImages.push(editingProduct.primary_image);
      }
      setImages(existingImages);
      setDescription(editingProduct.description || '');
      setVariants([createEmptyVariant(0)]);
    } else {
      setName('');
      setCategoryId(String(categories[0]?.id || ''));
      setCondition('new');
      setStatus('published');
      setWeightGram('500');
      setImages([]);
      setDescription('');
      setVariants([createEmptyVariant(0)]);
    }

    setShowUrlFallback(false);
    setManualUrl('');
    setIsDragging(false);
  }, [isOpen, editingProduct, categories]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = MAX_IMAGES - images.length;
    if (remainingSlots <= 0) {
      toast.error(`Maksimal ${MAX_IMAGES} foto per produk.`);
      return;
    }

    const selectedFiles = Array.from(fileList).slice(0, remainingSlots);
    setUploadingImages(true);

    try {
      const uploadedUrls: string[] = [];
      for (const rawFile of selectedFiles) {
        if (!rawFile.type.startsWith('image/')) {
          toast.error(`File "${rawFile.name}" bukan gambar yang valid.`);
          continue;
        }
        const preparedFile = await compressImageIfNeeded(rawFile);
        if (preparedFile.size > 3 * 1024 * 1024) {
          toast.error(`Ukuran "${rawFile.name}" terlalu besar (maks 3 MB).`);
          continue;
        }
        const res = await sellerApi.uploadImage(preparedFile, 'products');
        if (res.data?.url) {
          uploadedUrls.push(res.data.url);
        }
      }

      if (uploadedUrls.length > 0) {
        setImages((prev) => [...prev, ...uploadedUrls]);
        toast.success(`${uploadedUrls.length} foto berhasil diunggah.`);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengunggah foto produk.');
    } finally {
      setUploadingImages(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddManualUrl = () => {
    const clean = manualUrl.trim();
    if (!clean) return;
    if (images.length >= MAX_IMAGES) {
      toast.error(`Maksimal ${MAX_IMAGES} foto per produk.`);
      return;
    }
    setImages((prev) => [...prev, clean]);
    setManualUrl('');
  };

  const handleSetPrimaryImage = (idx: number) => {
    if (idx === 0) return;
    setImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(idx, 1);
      return [picked, ...next];
    });
  };

  const handleRemoveImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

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
          primary_image: images[0] || '',
          images,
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
          primary_image: images[0] || undefined,
          images,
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
          ? 'Perbarui foto, detail produk, dan status publikasi.'
          : 'Unggah foto langsung dari perangkat Anda, lalu atur varian harga dan stok.'
      }
    >
      <form id="seller-product-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Photo Upload Section */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-ink-primary">
              Foto Produk ({images.length}/{MAX_IMAGES})
            </label>
            <button
              type="button"
              onClick={() => setShowUrlFallback((v) => !v)}
              className="text-[11px] font-semibold text-brand-600 hover:underline inline-flex items-center gap-1"
            >
              <Link2 className="w-3 h-3" />
              {showUrlFallback ? 'Tutup input URL' : 'Atau tempel URL foto'}
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => handleFilesSelected(e.target.files)}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => {
              if (!uploadingImages && images.length < MAX_IMAGES) {
                fileInputRef.current?.click();
              }
            }}
            className={cn(
              'rounded-2xl border-2 border-dashed p-5 text-center transition-colors cursor-pointer',
              isDragging
                ? 'border-brand-500 bg-brand-50/70'
                : 'border-slate-200 bg-slate-50/70 hover:border-brand-300 hover:bg-brand-50/30',
              (uploadingImages || images.length >= MAX_IMAGES) && 'opacity-70 cursor-not-allowed'
            )}
          >
            {uploadingImages ? (
              <div className="flex flex-col items-center gap-2 py-2">
                <Loader2 className="w-7 h-7 text-brand-600 animate-spin" />
                <p className="text-xs font-semibold text-brand-700">Mengunggah foto...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-brand-600 shadow-2xs">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-ink-primary">
                  Klik untuk pilih foto atau seret gambar ke sini
                </p>
                <p className="text-[11px] text-ink-secondary">
                  Format JPG, PNG, atau WEBP. Foto besar otomatis dikompres agar cepat.
                </p>
              </div>
            )}
          </div>

          {showUrlFallback && (
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder="https://contoh.com/foto-produk.jpg"
                className="flex-1 p-2 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:border-brand-600"
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddManualUrl}>
                Tambahkan
              </Button>
            </div>
          )}

          {images.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 pt-1">
              {images.map((imgUrl, idx) => (
                <div
                  key={`${imgUrl}-${idx}`}
                  className={cn(
                    'relative group aspect-square rounded-xl overflow-hidden border bg-slate-100',
                    idx === 0 ? 'border-brand-600 ring-2 ring-brand-500/20' : 'border-slate-200'
                  )}
                >
                  <img
                    src={resolveMediaUrl(imgUrl)}
                    alt={`Foto produk ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {idx === 0 ? (
                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-brand-600 text-white text-[10px] font-bold">
                      Utama
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSetPrimaryImage(idx);
                      }}
                      className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      Jadikan Utama
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Hapus foto"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveImage(idx);
                    }}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-slate-900/75 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {images.length < MAX_IMAGES && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-square rounded-xl border border-dashed border-slate-300 hover:border-brand-500 bg-slate-50 hover:bg-brand-50/40 text-slate-500 hover:text-brand-600 flex flex-col items-center justify-center gap-1 transition-colors"
                >
                  <ImagePlus className="w-5 h-5" />
                  <span className="text-[10px] font-semibold">Tambah</span>
                </button>
              )}
            </div>
          )}
        </div>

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
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={submitting}
            disabled={uploadingImages}
          >
            {isEdit ? 'Simpan Perubahan' : 'Terbitkan Produk'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
