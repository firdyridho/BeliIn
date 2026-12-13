import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Filter,
  Search,
  RotateCcw,
  LayoutGrid,
  List,
  Heart,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { catalogApi } from '../api/catalog';
import { Category, Product } from '../types';
import { ProductCard } from '../components/catalog/ProductCard';
import { CatalogFilterSidebar } from '../components/catalog/CatalogFilterSidebar';
import {
  CatalogFilters,
  PAYMENT_METHOD_OPTIONS,
  PROMO_PROGRAM_OPTIONS,
  SHIPPING_OPTION_LIST,
} from '../components/catalog/catalogFilterOptions';
import { formatRupiah } from '../utils/formatters';
import { Button, EmptyState, Modal, ProductCardSkeleton, cn } from '../components/ui';
import { useWishlist } from '../utils/wishlist';

type SortOption = 'latest' | 'price_asc' | 'price_desc' | 'name_asc';

function parseListParam(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

function getOptionLabel(options: { value: string; label: string }[], value: string): string {
  return options.find((opt) => opt.value === value)?.label ?? value;
}

export const CatalogPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState<{ current_page?: number; last_page?: number; total?: number }>({});
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<SortOption>('latest');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchParams.get('search') || '');

  const { wishlistIds } = useWishlist();

  const selectedCategory = searchParams.get('category_id')
    ? Number(searchParams.get('category_id'))
    : undefined;
  const searchQuery = searchParams.get('search') || '';
  const promoParam = searchParams.get('promo') || '';
  const currentPage = searchParams.get('page') ? Number(searchParams.get('page')) : 1;

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  const appliedFilters: CatalogFilters = useMemo(
    () => ({
      isLocal: searchParams.get('is_local') === '1',
      locations: parseListParam(searchParams.get('locations')),
      paymentMethods: parseListParam(searchParams.get('payment_methods')),
      shippingOptions: parseListParam(searchParams.get('shipping_options')),
      promoPrograms: parseListParam(searchParams.get('promo_programs')),
      minPrice: searchParams.get('min_price') || '',
      maxPrice: searchParams.get('max_price') || '',
    }),
    [searchParams]
  );

  const hasActiveFilters = Boolean(
    selectedCategory ||
      searchQuery ||
      wishlistOnly ||
      appliedFilters.isLocal ||
      appliedFilters.locations.length > 0 ||
      appliedFilters.paymentMethods.length > 0 ||
      appliedFilters.shippingOptions.length > 0 ||
      appliedFilters.promoPrograms.length > 0 ||
      appliedFilters.minPrice ||
      appliedFilters.maxPrice
  );

  useEffect(() => {
    async function fetchCategories() {
      try {
        const res = await catalogApi.getCategories();
        setCategories(res.data || []);
      } catch (err) {
        console.error(err);
      }
    }
    fetchCategories();
  }, []);

  useEffect(() => {
    async function fetchProducts() {
      setLoading(true);
      try {
        const res = await catalogApi.getProducts({
          category_id: selectedCategory,
          search: searchQuery || undefined,
          promo: promoParam || undefined,
          page: currentPage,
          per_page: 16,
          is_local: appliedFilters.isLocal || undefined,
          locations: appliedFilters.locations.length ? appliedFilters.locations : undefined,
          payment_methods: appliedFilters.paymentMethods.length
            ? appliedFilters.paymentMethods
            : undefined,
          shipping_options: appliedFilters.shippingOptions.length
            ? appliedFilters.shippingOptions
            : undefined,
          promo_programs: appliedFilters.promoPrograms.length
            ? appliedFilters.promoPrograms
            : undefined,
          min_price: appliedFilters.minPrice ? Number(appliedFilters.minPrice) : undefined,
          max_price: appliedFilters.maxPrice ? Number(appliedFilters.maxPrice) : undefined,
        });
        setProducts(res.data || []);
        setMeta(res.meta || {});
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchProducts();
  }, [selectedCategory, searchQuery, promoParam, currentPage, appliedFilters]);

  const handleCategoryChange = (catId?: number) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('page');
    if (catId) {
      nextParams.set('category_id', catId.toString());
    } else {
      nextParams.delete('category_id');
    }
    setSearchParams(nextParams);
    setMobileFilterOpen(false);
  };

  const handleLocalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('page');
    if (localSearch.trim()) {
      nextParams.set('search', localSearch.trim());
    } else {
      nextParams.delete('search');
    }
    setSearchParams(nextParams);
  };

  const handlePageChange = (nextPage: number) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('page', String(nextPage));
    setSearchParams(nextParams);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyFilters = (filters: CatalogFilters) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('page');

    const setOrDelete = (key: string, value?: string) => {
      if (value) {
        nextParams.set(key, value);
      } else {
        nextParams.delete(key);
      }
    };

    setOrDelete('is_local', filters.isLocal ? '1' : undefined);
    setOrDelete('locations', filters.locations.length ? filters.locations.join(',') : undefined);
    setOrDelete(
      'payment_methods',
      filters.paymentMethods.length ? filters.paymentMethods.join(',') : undefined
    );
    setOrDelete(
      'shipping_options',
      filters.shippingOptions.length ? filters.shippingOptions.join(',') : undefined
    );
    setOrDelete(
      'promo_programs',
      filters.promoPrograms.length ? filters.promoPrograms.join(',') : undefined
    );
    setOrDelete('min_price', filters.minPrice || undefined);
    setOrDelete('max_price', filters.maxPrice || undefined);

    setSearchParams(nextParams);
    setMobileFilterOpen(false);
  };

  const handleRemoveFilterChip = (updater: (prev: CatalogFilters) => CatalogFilters) => {
    handleApplyFilters(updater(appliedFilters));
  };

  const handleResetFilters = () => {
    setSearchParams(new URLSearchParams());
    setSortBy('latest');
    setWishlistOnly(false);
    setLocalSearch('');
    setMobileFilterOpen(false);
  };

  const displayedProducts = useMemo(() => {
    let list = [...products];

    if (wishlistOnly) {
      list = list.filter((p) => wishlistIds.includes(p.id));
    }

    if (sortBy === 'price_asc') {
      list.sort(
        (a, b) => (a.min_price || a.base_price || 0) - (b.min_price || b.base_price || 0)
      );
    } else if (sortBy === 'price_desc') {
      list.sort(
        (a, b) => (b.min_price || b.base_price || 0) - (a.min_price || a.base_price || 0)
      );
    } else if (sortBy === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [products, sortBy, wishlistOnly, wishlistIds]);

  const activeCategoryName = categories.find((c) => c.id === selectedCategory)?.name;

  const activeFilterChips: { key: string; label: string; onRemove: () => void }[] = [
    ...(activeCategoryName
      ? [
          {
            key: 'category',
            label: `Kategori: ${activeCategoryName}`,
            onRemove: () => handleCategoryChange(undefined),
          },
        ]
      : []),
    ...(searchQuery
      ? [
          {
            key: 'search',
            label: `"${searchQuery}"`,
            onRemove: () => {
              const next = new URLSearchParams(searchParams);
              next.delete('search');
              next.delete('page');
              setSearchParams(next);
            },
          },
        ]
      : []),
    ...(wishlistOnly
      ? [
          {
            key: 'wishlist',
            label: 'Wishlist Saya',
            onRemove: () => setWishlistOnly(false),
          },
        ]
      : []),
    ...(appliedFilters.isLocal
      ? [
          {
            key: 'local',
            label: 'Lokal',
            onRemove: () => handleRemoveFilterChip((prev) => ({ ...prev, isLocal: false })),
          },
        ]
      : []),
    ...appliedFilters.locations.map((city) => ({
      key: `loc-${city}`,
      label: `Lokasi: ${city}`,
      onRemove: () =>
        handleRemoveFilterChip((prev) => ({
          ...prev,
          locations: prev.locations.filter((item) => item !== city),
        })),
    })),
    ...appliedFilters.paymentMethods.map((method) => ({
      key: `pay-${method}`,
      label: getOptionLabel(PAYMENT_METHOD_OPTIONS, method),
      onRemove: () =>
        handleRemoveFilterChip((prev) => ({
          ...prev,
          paymentMethods: prev.paymentMethods.filter((item) => item !== method),
        })),
    })),
    ...appliedFilters.shippingOptions.map((option) => ({
      key: `ship-${option}`,
      label: `Pengiriman: ${getOptionLabel(SHIPPING_OPTION_LIST, option)}`,
      onRemove: () =>
        handleRemoveFilterChip((prev) => ({
          ...prev,
          shippingOptions: prev.shippingOptions.filter((item) => item !== option),
        })),
    })),
    ...appliedFilters.promoPrograms.map((promo) => ({
      key: `promo-${promo}`,
      label: getOptionLabel(PROMO_PROGRAM_OPTIONS, promo),
      onRemove: () =>
        handleRemoveFilterChip((prev) => ({
          ...prev,
          promoPrograms: prev.promoPrograms.filter((item) => item !== promo),
        })),
    })),
    ...(appliedFilters.minPrice || appliedFilters.maxPrice
      ? [
          {
            key: 'price-range',
            label: `Harga: ${
              appliedFilters.minPrice ? formatRupiah(Number(appliedFilters.minPrice)) : 'Rp 0'
            } — ${
              appliedFilters.maxPrice ? formatRupiah(Number(appliedFilters.maxPrice)) : 'Maks'
            }`,
            onRemove: () =>
              handleRemoveFilterChip((prev) => ({
                ...prev,
                minPrice: '',
                maxPrice: '',
              })),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6 pb-16">
      {/* Header & Interactive Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-ink-primary tracking-tight">
              Katalog Produk BeliIn
            </h1>
            <p className="text-xs sm:text-sm text-ink-secondary mt-0.5">
              Menampilkan <strong className="text-ink-primary">{displayedProducts.length}</strong> produk
              {meta.total ? ` dari total ${meta.total} produk` : ''}
              {searchQuery ? ` untuk "${searchQuery}"` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Mobile Filter Trigger */}
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileFilterOpen(true)}
              leftIcon={<Filter className="w-3.5 h-3.5 text-brand-600" />}
            >
              Filter
            </Button>

            {/* Wishlist Quick Toggle */}
            <button
              type="button"
              onClick={() => setWishlistOnly((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all',
                wishlistOnly
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-surface-bg border-slate-200 text-ink-primary hover:border-rose-200'
              )}
            >
              <Heart
                className={cn('w-3.5 h-3.5', wishlistOnly ? 'fill-rose-500 text-rose-500' : 'text-slate-400')}
              />
              <span>Wishlist ({wishlistIds.length})</span>
            </button>

            {/* Sort Select */}
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-bg border border-slate-200 text-xs">
              <span className="text-ink-secondary hidden sm:inline">Urutkan:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Urutkan produk"
                className="bg-transparent font-bold text-ink-primary focus:outline-none cursor-pointer"
              >
                <option value="latest">Terbaru</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
                <option value="name_asc">Nama A - Z</option>
              </select>
            </div>

            {/* Grid / List View Switcher */}
            <div className="inline-flex items-center p-1 rounded-xl bg-surface-bg border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Tampilan Grid"
                className={cn(
                  'p-1.5 rounded-lg transition-colors',
                  viewMode === 'grid'
                    ? 'bg-white text-brand-600 shadow-2xs'
                    : 'text-ink-secondary hover:text-ink-primary'
                )}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="Tampilan List"
                className={cn(
                  'p-1.5 rounded-lg transition-colors',
                  viewMode === 'list'
                    ? 'bg-white text-brand-600 shadow-2xs'
                    : 'text-ink-secondary hover:text-ink-primary'
                )}
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              >
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Inline Catalog Search */}
        <div className="pt-3 border-t border-slate-100">
          <form onSubmit={handleLocalSearchSubmit} className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Saring nama atau deskripsi produk..."
              className="w-full pl-9 pr-20 py-2 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1 px-3 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold transition-colors"
            >
              Terapkan
            </button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 lg:gap-8">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden lg:block lg:col-span-1">
          <div className="sticky top-28">
            <CatalogFilterSidebar
              categories={categories}
              selectedCategory={selectedCategory}
              onCategoryChange={handleCategoryChange}
              appliedFilters={appliedFilters}
              onApplyFilters={handleApplyFilters}
            />
          </div>
        </aside>

        {/* Product Grid / List */}
        <div className="lg:col-span-3 space-y-4">
          {activeFilterChips.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-wrap items-center gap-2 shadow-2xs">
              <span className="text-xs font-semibold text-slate-500 mr-1">Filter Aktif:</span>
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-semibold transition-colors"
                >
                  <span>{chip.label}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <ProductCardSkeleton key={n} />
              ))}
            </div>
          ) : displayedProducts.length === 0 ? (
            <EmptyState
              icon={<Search className="w-7 h-7 text-brand-600" />}
              title="Tidak ada produk yang cocok"
              description="Coba ubah kata kunci pencarian, rentang harga, atau sesuaikan filter Anda."
              action={
                <Button variant="primary" size="md" onClick={handleResetFilters}>
                  Tampilkan Semua Produk
                </Button>
              }
            />
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6">
              {displayedProducts.map((product) => (
                <ProductCard key={product.id} product={product} layout="grid" />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {displayedProducts.map((product) => (
                <ProductCard key={product.id} product={product} layout="list" />
              ))}
            </div>
          )}

          {/* Pagination */}
          {meta.last_page && meta.last_page > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => handlePageChange(currentPage - 1)}
                leftIcon={<ChevronLeft className="w-4 h-4" />}
              >
                Sebelumnya
              </Button>
              <span className="px-3 py-1.5 text-xs font-bold text-ink-secondary">
                Halaman {currentPage} dari {meta.last_page}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= meta.last_page}
                onClick={() => handlePageChange(currentPage + 1)}
                rightIcon={<ChevronRight className="w-4 h-4" />}
              >
                Berikutnya
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Modal */}
      <Modal
        isOpen={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title="Filter Katalog"
        description="Sesuaikan kategori, lokasi, pengiriman & rentang harga"
        size="md"
      >
        <CatalogFilterSidebar
          categories={categories}
          selectedCategory={selectedCategory}
          onCategoryChange={handleCategoryChange}
          appliedFilters={appliedFilters}
          onApplyFilters={handleApplyFilters}
        />
      </Modal>
    </div>
  );
};
