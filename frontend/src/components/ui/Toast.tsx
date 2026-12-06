import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from './cn';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  title?: string;
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastItem extends Required<Omit<ToastOptions, 'title'>> {
  id: string;
  title?: string;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
  success: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  warning: (message: string, title?: string) => void;
  info: (message: string, title?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const variantStyles: Record<
  ToastVariant,
  { container: string; icon: React.ReactNode; titleColor: string }
> = {
  success: {
    container: 'bg-white border-emerald-200 text-ink-primary',
    icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
    titleColor: 'text-emerald-800',
  },
  error: {
    container: 'bg-white border-rose-200 text-ink-primary',
    icon: <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />,
    titleColor: 'text-rose-800',
  },
  warning: {
    container: 'bg-white border-amber-200 text-ink-primary',
    icon: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
    titleColor: 'text-amber-800',
  },
  info: {
    container: 'bg-white border-brand-200 text-ink-primary',
    icon: <Info className="w-5 h-5 text-brand-600 shrink-0" />,
    titleColor: 'text-brand-800',
  },
};

/**
 * Global toast provider to display non-blocking feedback instead of window.alert().
 */
export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, message, variant = 'info', durationMs = 4000 }: ToastOptions) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, variant, durationMs }]);

      if (durationMs > 0) {
        window.setTimeout(() => {
          dismiss(id);
        }, durationMs);
      }
    },
    [dismiss]
  );

  const success = useCallback(
    (message: string, title?: string) => showToast({ message, title, variant: 'success' }),
    [showToast]
  );
  const error = useCallback(
    (message: string, title?: string) => showToast({ message, title, variant: 'error' }),
    [showToast]
  );
  const warning = useCallback(
    (message: string, title?: string) => showToast({ message, title, variant: 'warning' }),
    [showToast]
  );
  const info = useCallback(
    (message: string, title?: string) => showToast({ message, title, variant: 'info' }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, success, error, warning, info }}>
      {children}

      {/* Floating Toast Container */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2.5 pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = variantStyles[toast.variant];
          return (
            <div
              key={toast.id}
              className={cn(
                'pointer-events-auto rounded-2xl border p-4 shadow-elevated flex items-start gap-3 animate-slide-up',
                style.container
              )}
            >
              {style.icon}
              <div className="flex-1 min-w-0">
                {toast.title && (
                  <p className={cn('text-xs font-bold mb-0.5', style.titleColor)}>{toast.title}</p>
                )}
                <p className="text-xs text-ink-secondary leading-relaxed break-words">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Tutup notifikasi"
                className="p-1 rounded-lg text-slate-400 hover:text-ink-primary hover:bg-slate-100 transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
