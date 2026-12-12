import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, ArrowRight, ExternalLink } from 'lucide-react';
import { RETURN_REASON_LABELS, RETURN_STATUS_LABELS } from '../../api/returns';
import { ReturnRequestItem } from '../../types';
import { formatDate, formatRupiah } from '../../utils/formatters';
import { resolveMediaUrl } from '../../utils/media';
import { EmptyState, cn } from '../ui';

interface FinanceReturnsSectionProps {
  returnsList: ReturnRequestItem[];
  searchQuery: string;
}

export const FinanceReturnsSection: React.FC<FinanceReturnsSectionProps> = ({
  returnsList,
  searchQuery,
}) => {
  const [returnStatusFilter, setReturnStatusFilter] = useState<string>('all');

  const filteredReturns = useMemo(() => {
    return returnsList.filter((ret) => {
      if (returnStatusFilter !== 'all' && ret.status !== returnStatusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          ret.return_number.toLowerCase().includes(q) ||
          (ret.order_number || '').toLowerCase().includes(q) ||
          (ret.store_name || '').toLowerCase().includes(q) ||
          (ret.buyer_name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [returnsList, returnStatusFilter, searchQuery]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: 'Semua' },
          { id: 'seller_approved', label: 'Siap Cairkan Refund' },
          { id: 'moderator_approved', label: 'Menunggu Seller' },
          { id: 'requested', label: 'Menunggu Moderator' },
          { id: 'refunded', label: 'Sudah Refund' },
          { id: 'closed', label: 'Ditutup' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setReturnStatusFilter(tab.id)}
            className={cn(
              'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
              returnStatusFilter === tab.id
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredReturns.length === 0 ? (
        <EmptyState
          icon={<RotateCcw className="w-7 h-7" />}
          title="Belum ada pengajuan retur"
          description="Klaim retur dari pembeli akan muncul di sini untuk ditinjau dan dicairkan dananya."
        />
      ) : (
        <div className="space-y-3">
          {filteredReturns.map((ret) => {
            const st = RETURN_STATUS_LABELS[ret.status] || {
              label: ret.status,
              tone: 'bg-slate-100 text-slate-700',
            };
            const canResolve = ret.status === 'seller_approved';

            return (
              <div
                key={ret.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-ink-primary">
                      {ret.return_number}
                    </span>
                    <span className={cn('px-2 py-0.5 rounded-md text-[10px] font-bold', st.tone)}>
                      {st.label}
                    </span>
                    <span className="text-[11px] text-ink-secondary">
                      • Order: {ret.order_number || '-'} • Toko: {ret.store_name || '-'}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-ink-primary">
                    Pembeli: {ret.buyer_name} —{' '}
                    {RETURN_REASON_LABELS[ret.reason_code] || ret.reason_code}
                  </p>
                  <p className="text-xs text-ink-secondary">{ret.reason_detail}</p>

                  {ret.moderator_note && (
                    <p className="text-[11px] bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 text-indigo-800">
                      Verifikasi Moderator: {ret.moderator_note}
                    </p>
                  )}

                  {ret.seller_note && (
                    <p className="text-[11px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-ink-primary">
                      Catatan Seller: {ret.seller_note}
                    </p>
                  )}

                  {ret.finance_note && (
                    <p className="text-[11px] bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-emerald-800">
                      Keputusan Finance ({ret.resolved_by_name || 'Finance'}): {ret.finance_note}
                    </p>
                  )}

                  <div className="flex items-center gap-4 text-[11px] text-ink-secondary pt-1">
                    <span className="tabular-nums">
                      Nominal Refund:{' '}
                      <strong className="text-rose-700">{formatRupiah(ret.refund_amount)}</strong>
                    </span>
                    <span>Diajukan: {formatDate(ret.created_at)}</span>
                    {ret.evidence_image && (
                      <a
                        href={resolveMediaUrl(ret.evidence_image)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                      >
                        Lihat Foto Bukti <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  <Link
                    to={`/finance/returns/${ret.id}`}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors',
                      canResolve
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'border border-slate-200 text-ink-primary hover:bg-slate-50'
                    )}
                  >
                    {canResolve ? 'Tinjau & Proses' : 'Lihat Detail'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
