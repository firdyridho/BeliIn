import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Truck,
  Package,
  MapPin,
  AlertCircle,
  Copy,
  Check,
} from 'lucide-react';
import { Shipment } from '../../types';
import { formatDate } from '../../utils/formatters';
import { useToast, cn } from '../ui';

interface TrackingTimelineProps {
  shipment: Shipment;
}

const PROGRESS_STEPS = [
  { key: 'picked_up', label: 'Pickup Kurir', icon: Package },
  { key: 'in_transit', label: 'Dalam Transit', icon: Truck },
  { key: 'out_for_delivery', label: 'Sedang Diantar', icon: MapPin },
  { key: 'delivered', label: 'Terkirim', icon: CheckCircle2 },
];

function getStepIndex(status: string): number {
  switch (status) {
    case 'picked_up':
      return 0;
    case 'in_transit':
      return 1;
    case 'out_for_delivery':
      return 2;
    case 'delivered':
      return 3;
    default:
      return -1;
  }
}

export const TrackingTimeline: React.FC<TrackingTimelineProps> = ({ shipment }) => {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  const s = shipment as any;
  const events = s.events || s.tracking_events || [];
  const providerName = s.provider_name || s.provider?.name || 'AnterIn Express';
  const serviceName = s.service_name || s.service?.service_name || 'Reguler';
  const activeStep = getStepIndex(shipment.status);

  const handleCopyResi = () => {
    navigator.clipboard.writeText(shipment.tracking_number);
    setCopied(true);
    toast.success(`Nomor resi ${shipment.tracking_number} berhasil disalin.`);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const getStatusIcon = (status: string, isLatest: boolean) => {
    switch (status) {
      case 'delivered':
        return (
          <CheckCircle2
            className={`w-4 h-4 ${isLatest ? 'text-emerald-600' : 'text-slate-400'}`}
          />
        );
      case 'out_for_delivery':
      case 'in_transit':
        return (
          <Truck
            className={`w-4 h-4 ${isLatest ? 'text-anterin-600' : 'text-slate-400'}`}
          />
        );
      case 'picked_up':
        return (
          <Package
            className={`w-4 h-4 ${isLatest ? 'text-brand-600' : 'text-slate-400'}`}
          />
        );
      case 'failed':
        return <AlertCircle className="w-4 h-4 text-rose-600" />;
      default:
        return <Clock className={`w-4 h-4 ${isLatest ? 'text-amber-600' : 'text-slate-400'}`} />;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-anterin-50 border border-anterin-100 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5 text-anterin-600" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-ink-primary">
              {providerName} — {serviceName}
            </h4>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-ink-secondary">
                No. Resi:{' '}
                <code className="font-mono font-bold text-ink-primary">
                  {shipment.tracking_number}
                </code>
              </span>
              <button
                type="button"
                onClick={handleCopyResi}
                aria-label="Salin nomor resi"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-ink-primary transition-colors"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Disalin' : 'Salin'}</span>
              </button>
            </div>
          </div>
        </div>

        <span
          className={cn(
            'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border',
            shipment.status === 'delivered'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : shipment.status === 'failed'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-anterin-50 text-anterin-700 border-anterin-200'
          )}
        >
          <span
            className={cn(
              'w-1.5 h-1.5 rounded-full',
              shipment.status === 'delivered'
                ? 'bg-emerald-500'
                : shipment.status === 'failed'
                  ? 'bg-rose-500'
                  : 'bg-anterin-500 animate-pulse'
            )}
          />
          {shipment.status.replace(/_/g, ' ').toUpperCase()}
        </span>
      </div>

      {/* Horizontal 4-Stage Progress Bar */}
      {shipment.status !== 'failed' && (
        <div className="grid grid-cols-4 gap-2">
          {PROGRESS_STEPS.map((step, idx) => {
            const completed = activeStep >= idx;
            const current = activeStep === idx;
            const Icon = step.icon;
            return (
              <div key={step.key} className="space-y-2 text-center">
                <div className="relative flex items-center justify-center">
                  <div
                    className={cn(
                      'w-9 h-9 rounded-xl flex items-center justify-center border transition-all',
                      completed
                        ? 'bg-anterin-500 border-anterin-500 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-400',
                      current && 'ring-4 ring-anterin-500/20'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <p
                  className={cn(
                    'text-[10px] sm:text-[11px] font-semibold leading-tight',
                    completed ? 'text-ink-primary' : 'text-ink-muted'
                  )}
                >
                  {step.label}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Event History */}
      {events.length === 0 ? (
        <div className="text-center py-8 text-slate-400 bg-surface-bg rounded-xl border border-slate-100">
          <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p className="text-xs font-medium text-ink-secondary">
            Belum ada riwayat pergerakan untuk paket ini.
          </p>
        </div>
      ) : (
        <div className="relative pl-6 space-y-4 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
          {events.map((event: any, idx: number) => {
            const isLatest = idx === events.length - 1;
            const evStatus = event.event_code || event.status || 'in_transit';
            const evLocation = event.location || 'Hub Transit AnterIn';
            const evTime = event.event_at || event.event_time;
            const evDesc =
              event.description || event.event_description || 'Paket dalam proses pengantaran';

            return (
              <div key={event.id || idx} className="relative flex items-start gap-4">
                <div
                  className={cn(
                    'absolute -left-[24px] top-1 w-6 h-6 rounded-full flex items-center justify-center bg-white border-2',
                    isLatest ? 'border-anterin-500 shadow-xs' : 'border-slate-300'
                  )}
                >
                  {getStatusIcon(evStatus, isLatest)}
                </div>
                <div
                  className={cn(
                    'flex-1 rounded-xl p-3.5 border transition-colors',
                    isLatest
                      ? 'bg-anterin-50/50 border-anterin-200/80'
                      : 'bg-surface-bg border-slate-100'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-ink-primary flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-anterin-500 shrink-0" />
                      {evLocation}
                    </span>
                    <span className="text-[11px] text-ink-secondary font-medium">
                      {formatDate(evTime)}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary leading-relaxed">{evDesc}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
