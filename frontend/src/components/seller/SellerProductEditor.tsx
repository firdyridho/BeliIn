import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Layers,
  Link2,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Category, GlobalReturnPolicy } from '../../types';
import { sellerApi } from '../../api/seller';
import { returnsApi } from '../../api/returns';
import { compressImageIfNeeded, resolveMediaUrl } from '../../utils/media';
import { Button, useToast, cn } from '../ui';

interface VariantDraft {
  sku: string;
  variant_name: string;
  price_amount: string;
  compare_at_price_amount: string;
  initial_stock: string;
}

interface SellerProductEditorProps {
  categories: Category[];
  editingProduct: any | null;
  onCancel: () => void;
  onSaved: () => Promise<void> | void;
}

const MAX_IMAGES = 5;

const createEmptyVariant = (index: number): VariantDraft => ({
  sku: `SKU-${Date.now().toString().slice(-5)}-${index + 1}`,
  variant_name: index === 0 ? 'Reguler' : `Varian ${index + 1}`,
  price_amount: '',
  compare_at_price_amount: '',
  initial_stock: '10',
});

export const SellerProductEditor: React.FC<SellerProductEditorProps> = ({
  categories,
  editingProduct,
  onCancel,
  onSaved,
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
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [showUrlFallback, setShowUrlFallback] = useState(false);
  const [manualUrl, setManualUrl] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [description, setDescription] = useState('');
  const [returnWindowDays, setReturnWindowDays] = useState('');
  const [returnPolicyNote, setReturnPolicyNote] = useState('');
  const [globalReturnPolicy, setGlobalReturnPolicy] = useState<GlobalReturnPolicy | null>(null);
  const [variants, setVariants] = useState<VariantDraft[]>([createEmptyVariant(0)]);
  const [submittingMode, setSubmittingMode] = useState<'draft' | 'published' | null>(null);

  useEffect(() => {
    returnsApi.getGlobalPolicy().then((r) => setGlobalReturnPolicy(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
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
      setActiveImgIdx(0);
      setDescription(editingProduct.description || '');
      setReturnWindowDays(
        editingProduct.return_window_days !== null && editingProduct.return_window_days !== undefined
          ? String(editingProduct.return_window_days)
          : ''
      );
      setReturnPolicyNote(editingProduct.return_policy_note || '');
      setVariants([createEmptyVariant(0)]);
    } else {
      setName('');
      setCategoryId(String(categories[0]?.id || ''));
      setCondition('new');
      setStatus('published');
      setWeightGram('500');
      setImages([]);
      setActiveImgIdx(0);
      setDescription('');
      setReturnWindowDays('');
      setReturnPolicyNote('');
      setVariants([createEmptyVariant(0)]);
    }
    setShowUrlFallback(false);
    setManualUrl('');
  }, [editingProduct, categories]);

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
        setImages((prev) => {
          const next = [...prev, ...uploadedUrls];
          setActiveImgIdx(prev.length);
          return next;
        });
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
    setImages((prev) => {
      const next = [...prev, clean];
      setActiveImgIdx(next.length - 1);
      return next;
    });
    setManualUrl('');
  };

  const handleSetPrimaryImage = (idx: number) => {
    if (idx === 0) return;
    setImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(idx, 1);
      return [picked, ...next];
    });
    setActiveImgIdx(0);
  };

  const handleRemoveImage = (idx: number) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setActiveImgIdx((cur) => Math.max(0, Math.min(cur, next.length - 1)));
      return next;
    });
  };

  const handleVariantChange = (idx: number, field: keyof VariantDraft, value: string) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v)));
  };

  const saveProduct = async (targetStatus: 'draft' | 'published' | 'archived') => {
    if (!name.trim()) {
      toast.error('Nama produk wajib diisi.');
      return;
    }
    if (!categoryId) {
      toast.error('Pilih kategori produk terlebih dahulu.');
      return;
    }

    setSubmittingMode(targetStatus === 'draft' ? 'draft' : 'published');
    try {
      if (isEdit) {
        await sellerApi.updateProduct(editingProduct.id, {
          category_id: Number(categoryId),
          name: name.trim(),
          description: description.trim() || undefined,
          condition,
          status: targetStatus,
          weight_gram: Math.max(1, Number(weightGram) || 1),
          return_window_days: returnWindowDays.trim() !== '' ? Number(returnWindowDays) : null,
          return_policy_note: returnPolicyNote.trim() || null,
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
          status: targetStatus === 'draft' ? 'draft' : 'published',
          weight_gram: Math.max(1, Number(weightGram) || 1),
          return_window_days: returnWindowDays.trim() !== '' ? Number(returnWindowDays) : null,
          return_policy_note: returnPolicyNote.trim() || null,
          primary_image: images[0] || undefined,
          images,
          variants: parsedVariants,
        });
        toast.success(
          targetStatus === 'draft'
            ? 'Produk disimpan sebagai Draft.'
            : 'Produk berhasil diterbitkan ke katalog!'
        );
      }

      await onSaved();
      onCancel();
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      const firstError = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      toast.error(String(firstError || err.response?.data?.message || 'Gagal menyimpan produk.'));
    } finally {
      setSubmittingMode(null);
    }
  };

  const previewUrl = resolveMediaUrl(images[activeImgIdx] || images[0]);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:px-6 shadow-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
            aria-label="Kembali ke daftar produk"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base font-extrabold text-ink-primary">
              {isEdit ? 'Edit Produk Toko' : 'Tambah Produk Baru'}
            </h2>
            <p className="text-[11px] text-ink-secondary">
              {isEdit
                ? 'Perbarui detail, foto, dan status publikasi produk Anda.'
                : 'Lengkapi informasi produk, foto, varian harga, dan stok awal.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            isLoading={submittingMode === 'draft'}
            disabled={uploadingImages || submittingMode !== null}
            onClick={() => saveProduct('draft')}
            leftIcon={<Save className="w-3.5 h-3.5" />}
          >
            Simpan Draft
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={submittingMode === 'published'}
            disabled={uploadingImages || submittingMode !== null}
            onClick={() => saveProduct(isEdit ? status : 'published')}
            leftIcon={<Check className="w-4 h-4" />}
          >
            {isEdit ? 'Simpan Produk' : 'Terbitkan Produk'}
          </Button>
        </div>
      </div>

      {/* 2-Column Layout inspired by SalesSync Add Product */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (7 cols): General Information + Pricing & Variants */}
        <div className="lg:col-span-7 space-y-5">
          {/* General Information Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
            <h3 className="text-sm font-extrabold text-ink-primary">Informasi Umum</h3>

            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                Nama Produk <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Jaket Outdoor Anti Air All-Weather"
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                Deskripsi Produk
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan keunggulan bahan, fitur utama, garansi, dan isi paket..."
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                  Kondisi Barang
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'new', label: 'Baru' },
                    { value: 'used', label: 'Bekas' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCondition(opt.value as 'new' | 'used')}
                      className={cn(
                        'py-2 px-3 rounded-xl text-xs font-bold border transition-all',
                        condition === opt.value
                          ? 'bg-brand-50 border-brand-600 text-brand-700'
                          : 'bg-slate-50 border-slate-200 text-ink-secondary hover:bg-slate-100'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                  Berat Paket (gram) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={weightGram}
                  onChange={(e) => setWeightGram(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                />
              </div>
            </div>
          </div>

          {/* Pricing & Variants Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-brand-600" />
                <h3 className="text-sm font-extrabold text-ink-primary">
                  {isEdit ? 'Varian & Stok Produk' : 'Harga, Varian & Stok'}
                </h3>
              </div>
              {!isEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setVariants((prev) => [...prev, createEmptyVariant(prev.length)])}
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                >
                  Tambah Varian
                </Button>
              )}
            </div>

            {isEdit ? (
              <div className="space-y-2.5">
                <p className="text-xs text-ink-secondary">
                  Varian terdaftar pada produk ini (untuk ubah jumlah stok silakan buka menu{' '}
                  <strong>Stok &amp; Inventori</strong>):
                </p>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {(editingProduct.variants || []).map((v: any) => (
                    <div
                      key={v.id}
                      className="p-3 bg-slate-50/70 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-ink-primary">{v.variant_name}</p>
                        <p className="text-[11px] font-mono text-ink-secondary">{v.sku}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-extrabold text-brand-700">
                          Rp {Number(v.price_amount || 0).toLocaleString('id-ID')}
                        </p>
                        <p className="text-[11px] text-ink-secondary">
                          Stok: {v.available_quantity ?? 0}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {variants.map((variant, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-ink-secondary">
                        Varian #{idx + 1}
                      </span>
                      {variants.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setVariants((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-600 hover:text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                          Nama Varian <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={variant.variant_name}
                          onChange={(e) => handleVariantChange(idx, 'variant_name', e.target.value)}
                          placeholder="Mis: Hitam / XL"
                          className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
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
                          className="w-full p-2.5 text-xs font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                          className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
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
                          className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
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
                          className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Upload Img + Category & Status */}
        <div className="lg:col-span-5 space-y-5">
          {/* Upload Img Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-ink-primary">
                Upload Foto Produk ({images.length}/{MAX_IMAGES})
              </h3>
              <button
                type="button"
                onClick={() => setShowUrlFallback((v) => !v)}
                className="text-[11px] font-semibold text-brand-600 hover:underline inline-flex items-center gap-1"
              >
                <Link2 className="w-3 h-3" />
                {showUrlFallback ? 'Tutup URL' : 'Pakai URL'}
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

            {/* Large Main Preview or Dropzone */}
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
                if (!previewUrl && !uploadingImages) {
                  fileInputRef.current?.click();
                }
              }}
              className={cn(
                'relative aspect-square rounded-2xl overflow-hidden border flex items-center justify-center transition-all',
                previewUrl
                  ? 'bg-slate-100 border-slate-200'
                  : 'border-2 border-dashed border-slate-200 bg-slate-50 cursor-pointer hover:border-brand-400 hover:bg-brand-50/30',
                isDragging && 'border-brand-500 bg-brand-50/60'
              )}
            >
              {uploadingImages ? (
                <div className="flex flex-col items-center gap-2 text-center p-4">
                  <Loader2 className="w-8 h-8 text-brand-600 animate-spin" />
                  <p className="text-xs font-bold text-brand-700">Mengunggah foto...</p>
                </div>
              ) : previewUrl ? (
                <>
                  <img
                    src={previewUrl}
                    alt="Preview produk"
                    className="w-full h-full object-cover"
                  />
                  {activeImgIdx === 0 ? (
                    <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-brand-600 text-white text-[10px] font-bold shadow-xs">
                      Foto Utama
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSetPrimaryImage(activeImgIdx)}
                      className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-900/80 hover:bg-brand-600 text-white text-[11px] font-semibold transition-colors"
                    >
                      Jadikan Foto Utama
                    </button>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 text-center p-6">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-brand-600 shadow-xs">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-bold text-ink-primary">
                    Klik atau seret foto produk ke sini
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    JPG, PNG, WEBP • Otomatis dikompres
                  </p>
                </div>
              )}
            </div>

            {/* Thumbnail Strip */}
            <div className="grid grid-cols-5 gap-2">
              {images.map((imgUrl, idx) => (
                <div
                  key={`${imgUrl}-${idx}`}
                  className={cn(
                    'relative group aspect-square rounded-xl overflow-hidden border cursor-pointer bg-slate-100',
                    activeImgIdx === idx
                      ? 'border-brand-600 ring-2 ring-brand-500/20'
                      : 'border-slate-200'
                  )}
                  onClick={() => setActiveImgIdx(idx)}
                >
                  <img
                    src={resolveMediaUrl(imgUrl)}
                    alt={`Thumb ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label="Hapus foto"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveImage(idx);
                    }}
                    className="absolute top-1 right-1 w-5 h-5 rounded bg-slate-900/75 hover:bg-rose-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}

              {images.length < MAX_IMAGES && (
                <button
                  type="button"
                  disabled={uploadingImages}
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-square rounded-xl border border-dashed border-slate-300 hover:border-brand-500 bg-slate-50 hover:bg-brand-50/40 text-slate-500 hover:text-brand-600 flex flex-col items-center justify-center gap-0.5 transition-colors"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span className="text-[10px] font-semibold">Tambah</span>
                </button>
              )}
            </div>

            {showUrlFallback && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="url"
                  value={manualUrl}
                  onChange={(e) => setManualUrl(e.target.value)}
                  placeholder="https://contoh.com/foto.jpg"
                  className="flex-1 p-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                />
                <Button type="button" variant="outline" size="sm" onClick={handleAddManualUrl}>
                  Tambah
                </Button>
              </div>
            )}
          </div>

          {/* Category & Status Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
            <h3 className="text-sm font-extrabold text-ink-primary">Kategori &amp; Publikasi</h3>

            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                Kategori Produk <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {isEdit && (
              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                  Status Tampil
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
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                >
                  <option value="published">Published (Tampil di Katalog)</option>
                  <option value="draft">Draft (Disembunyikan)</option>
                  <option value="archived">Archived (Diarsipkan)</option>
                </select>
              </div>
            )}
          </div>

          {/* Product Return Standard Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-3.5">
            <div>
              <h3 className="text-sm font-extrabold text-ink-primary">
                Standar Retur Khusus Produk (Opsional)
              </h3>
              <p className="text-[11px] text-ink-secondary mt-0.5">
                Standar minimum aplikasi BeliIn:{' '}
                <strong>Minimal {globalReturnPolicy?.min_return_window_days ?? 3} hari</strong>{' '}
                (maks {globalReturnPolicy?.max_return_window_days ?? 14} hari). Aturan produk tidak boleh melemahkan atau bertentangan dengan standar platform.
              </p>
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Batas Hari Garansi Retur Produk
              </label>
              <input
                type="number"
                min={globalReturnPolicy?.min_return_window_days ?? 3}
                max={globalReturnPolicy?.max_return_window_days ?? 14}
                value={returnWindowDays}
                onChange={(e) => setReturnWindowDays(e.target.value)}
                placeholder={`Default: ${globalReturnPolicy?.min_return_window_days ?? 3} hari`}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Syarat Retur Tambahan Produk
              </label>
              <textarea
                rows={2}
                value={returnPolicyNote}
                onChange={(e) => setReturnPolicyNote(e.target.value)}
                placeholder="Contoh: Sertakan video unboxing utuh serta segel garansi belum dibuka."
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
