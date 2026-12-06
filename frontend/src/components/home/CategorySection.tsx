import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  LayoutGrid,
  Laptop,
  Smartphone,
  Shirt,
  Home,
  Utensils,
  Headphones,
  Watch,
  HeartPulse,
  Dumbbell,
  BookOpen,
  Gamepad2,
  Sparkles,
  Truck,
  Store,
  Package,
} from 'lucide-react';
import { Category } from '../../types';
import { Skeleton } from '../ui';

interface CategorySectionProps {
  categories: Category[];
  loading: boolean;
}

function getCategoryVisual(name: string): { icon: React.ReactNode; boxClass: string } {
  const n = name.toLowerCase();
  if (n.includes('laptop') || n.includes('komputer')) {
    return { icon: <Laptop className="w-5 h-5" />, boxClass: 'bg-blue-50 text-blue-600 border-blue-100 group-hover:bg-blue-600 group-hover:text-white' };
  }
  if (n.includes('gadget') || n.includes('handphone') || n.includes('hp') || n.includes('elektronik')) {
    return { icon: <Smartphone className="w-5 h-5" />, boxClass: 'bg-indigo-50 text-indigo-600 border-indigo-100 group-hover:bg-indigo-600 group-hover:text-white' };
  }
  if (n.includes('audio') || n.includes('musik')) {
    return { icon: <Headphones className="w-5 h-5" />, boxClass: 'bg-sky-50 text-sky-600 border-sky-100 group-hover:bg-sky-600 group-hover:text-white' };
  }
  if (n.includes('fashion') || n.includes('pakaian') || n.includes('baju') || n.includes('sepatu')) {
    return { icon: <Shirt className="w-5 h-5" />, boxClass: 'bg-rose-50 text-rose-600 border-rose-100 group-hover:bg-rose-600 group-hover:text-white' };
  }
  if (n.includes('rumah') || n.includes('furniture') || n.includes('dapur')) {
    return { icon: <Home className="w-5 h-5" />, boxClass: 'bg-amber-50 text-amber-600 border-amber-100 group-hover:bg-amber-600 group-hover:text-white' };
  }
  if (n.includes('makanan') || n.includes('minuman') || n.includes('kuliner')) {
    return { icon: <Utensils className="w-5 h-5" />, boxClass: 'bg-orange-50 text-orange-600 border-orange-100 group-hover:bg-orange-600 group-hover:text-white' };
  }
  if (n.includes('jam') || n.includes('aksesoris')) {
    return { icon: <Watch className="w-5 h-5" />, boxClass: 'bg-slate-100 text-slate-700 border-slate-200 group-hover:bg-slate-800 group-hover:text-white' };
  }
  if (n.includes('kesehatan') || n.includes('kecantikan')) {
    return { icon: <HeartPulse className="w-5 h-5" />, boxClass: 'bg-emerald-50 text-emerald-600 border-emerald-100 group-hover:bg-emerald-600 group-hover:text-white' };
  }
  if (n.includes('olahraga') || n.includes('sport')) {
    return { icon: <Dumbbell className="w-5 h-5" />, boxClass: 'bg-teal-50 text-teal-600 border-teal-100 group-hover:bg-teal-600 group-hover:text-white' };
  }
  if (n.includes('buku') || n.includes('edukasi')) {
    return { icon: <BookOpen className="w-5 h-5" />, boxClass: 'bg-cyan-50 text-cyan-600 border-cyan-100 group-hover:bg-cyan-600 group-hover:text-white' };
  }
  if (n.includes('game') || n.includes('hobi')) {
    return { icon: <Gamepad2 className="w-5 h-5" />, boxClass: 'bg-violet-50 text-violet-600 border-violet-100 group-hover:bg-violet-600 group-hover:text-white' };
  }
  return { icon: <Sparkles className="w-5 h-5" />, boxClass: 'bg-blue-50 text-blue-600 border-blue-100 group-hover:bg-blue-600 group-hover:text-white' };
}

/**
 * Shopee-style white horizontal icon strip combining quick shortcuts and API categories.
 */
export const CategorySection: React.FC<CategorySectionProps> = ({ categories, loading }) => {
  const quickShortcuts = [
    {
      to: '/catalog',
      label: 'Semua Produk',
      icon: <LayoutGrid className="w-5 h-5" />,
      boxClass: 'bg-blue-50 text-blue-600 border-blue-100 group-hover:bg-blue-600 group-hover:text-white',
    },
    {
      to: '/tracking',
      label: 'Lacak AnterIn',
      icon: <Truck className="w-5 h-5" />,
      boxClass: 'bg-cyan-50 text-cyan-600 border-cyan-100 group-hover:bg-cyan-600 group-hover:text-white',
    },
    {
      to: '/orders',
      label: 'Pesanan Saya',
      icon: <Package className="w-5 h-5" />,
      boxClass: 'bg-indigo-50 text-indigo-600 border-indigo-100 group-hover:bg-indigo-600 group-hover:text-white',
    },
    {
      to: '/seller/dashboard',
      label: 'Seller Centre',
      icon: <Store className="w-5 h-5" />,
      boxClass: 'bg-emerald-50 text-emerald-600 border-emerald-100 group-hover:bg-emerald-600 group-hover:text-white',
    },
  ];

  return (
    <section className="bg-white rounded-xl border border-slate-200/80 shadow-card p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm sm:text-base font-extrabold text-slate-900 uppercase tracking-wide">
          Kategori &amp; Layanan BeliIn
        </h2>
        <Link
          to="/catalog"
          className="text-xs font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          <span>Lihat Semua</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-10 gap-3">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
            <div key={idx} className="flex flex-col items-center gap-2">
              <Skeleton className="w-12 h-12 rounded-2xl" />
              <Skeleton className="h-3 w-14 rounded-md" />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex lg:grid lg:grid-cols-10 gap-3 sm:gap-4 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
          {quickShortcuts.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className="group min-w-[78px] lg:min-w-0 flex flex-col items-center text-center gap-2"
            >
              <div
                className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-all duration-200 group-hover:-translate-y-0.5 ${item.boxClass}`}
              >
                {item.icon}
              </div>
              <span className="text-[11px] font-semibold text-slate-800 group-hover:text-blue-600 leading-tight line-clamp-2">
                {item.label}
              </span>
            </Link>
          ))}

          {categories.map((cat) => {
            const visual = getCategoryVisual(cat.name);
            return (
              <Link
                key={cat.id}
                to={`/catalog?category_id=${cat.id}`}
                className="group min-w-[78px] lg:min-w-0 flex flex-col items-center text-center gap-2"
              >
                <div
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-all duration-200 group-hover:-translate-y-0.5 ${visual.boxClass}`}
                >
                  {visual.icon}
                </div>
                <span className="text-[11px] font-semibold text-slate-800 group-hover:text-blue-600 leading-tight line-clamp-2">
                  {cat.name}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
};
