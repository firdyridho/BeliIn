import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote } from 'lucide-react';
import { FinancePayoutItem } from '../../api/finance';
import { formatDate, formatRupiah } from '../../utils/formatters';
import { EmptyState, cn } from '../ui';

interface FinancePayoutsSectionProps {
  payoutsList: FinancePayoutItem[];
  searchQuery: string;
}

export const FinancePayoutsSection: React.FC<FinancePayoutsSectionProps> = ({
  payoutsList,
  searchQuery,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filteredPayouts = useMemo(() => {
    return payoutsList.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.reference_number.toLowerCase().includes(q) ||
          p.store_name.toLowerCase().includes(q) ||
          p.seller_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [payoutsList, statusFilter, searchQuery]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: 'Semua' },
          { id: 'pending', label: 'Menunggu Persetujuan' },
          { id: 'completed', label: 'Berhasil Dicairkan' },
          { id: 'rejected', label: 'Ditolak' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={cn(
              'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
              statusFilter === tab.id
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredPayouts.length === 0 ? (
        <EmptyState
          icon={<Banknote className="w-7 h-7" />}
          title="Belum ada pencairan dana seller"
          description="Penarikan saldo keuntungan oleh seller akan tercatat di halaman ini."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-ink-secondary text-[11px] font-semibold">
                <tr>
                  <th className="px-4 py-3">Referensi</th>
                  <th className="px-4 py-3">Toko / Seller</th>
                  <th className="px-4 py-3">Rekening Tujuan</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-right">Admin</th>
                  <th className="px-4 py-3 text-right">Bersih</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayouts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-ink-primary">
                      {p.reference_number}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-ink-primary">{p.store_name}</p>
                      <p className="text-[11px] text-ink-secondary">{p.seller_name}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{p.account_summary}</td>
                    <td className="px-4 py-3 text-right font-semibold text-ink-primary tabular-nums">
                      {formatRupiah(p.amount)}
                    </td>
                    <td className="px-4 py-3 text-right text-ink-secondary tabular-nums">
                      {p.fee_amount > 0 ? formatRupiah(p.fee_amount) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-emerald-700 tabular-nums">
                      {formatRupiah(p.net_amount)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                          p.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : p.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-800'
                        )}
                      >
                        {p.status === 'pending'
                          ? 'Menunggu'
                          : p.status === 'completed'
                          ? 'Selesai'
                          : 'Ditolak'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-ink-secondary whitespace-nowrap">
                      {p.created_at ? formatDate(p.created_at) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        to={`/finance/payouts/${p.id}`}
                        className={cn(
                          'inline-flex items-center px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors',
                          p.status === 'pending'
                            ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                            : 'border border-slate-200 text-ink-primary hover:bg-slate-50'
                        )}
                      >
                        {p.status === 'pending' ? 'Tinjau' : 'Detail'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
