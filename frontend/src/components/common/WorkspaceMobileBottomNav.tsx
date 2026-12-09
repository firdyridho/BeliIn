import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MoreHorizontal, X, ArrowLeft, LogOut } from 'lucide-react';
import { cn } from '../ui';

export interface WorkspaceNavItem {
  id: string;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  alertDot?: boolean;
}

interface WorkspaceMobileBottomNavProps {
  items: WorkspaceNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  onLogout: () => void;
  accentClass?: string;
  accentBgClass?: string;
  /** Max direct tabs before grouping remaining items into "Menu" bottom sheet */
  maxDirectTabs?: number;
}

/**
 * Sticky mobile footer navigation bar for all workspace dashboards.
 * Replaces desktop sidebars cleanly on screens < lg.
 */
export const WorkspaceMobileBottomNav: React.FC<WorkspaceMobileBottomNavProps> = ({
  items,
  activeId,
  onSelect,
  onLogout,
  accentClass = 'text-brand-600',
  accentBgClass = 'bg-brand-50',
  maxDirectTabs = 4,
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);

  const directItems = items.slice(0, maxDirectTabs);
  const extraItems = items.slice(maxDirectTabs);
  const cols = directItems.length + 1;

  return (
    <>
      <nav
        aria-label="Navigasi panel mobile"
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-elevated px-1.5 py-1.5"
      >
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {directItems.map((item) => {
            const Icon = item.icon;
            const active = activeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.id);
                  setSheetOpen(false);
                }}
                className={cn(
                  'relative flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold transition-colors min-w-0',
                  active ? accentClass : 'text-ink-secondary hover:text-ink-primary'
                )}
              >
                <span
                  className={cn(
                    'relative flex items-center justify-center w-8 h-6 rounded-lg transition-colors',
                    active && accentBgClass
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -top-1 -right-1.5 min-w-[15px] h-3.5 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center border border-white">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                  {item.badge === undefined && item.alertDot && (
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 border border-white" />
                  )}
                </span>
                <span className="mt-0.5 truncate max-w-full px-0.5">
                  {item.shortLabel || item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSheetOpen((prev) => !prev)}
            className={cn(
              'relative flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold transition-colors',
              sheetOpen || extraItems.some((i) => i.id === activeId)
                ? accentClass
                : 'text-ink-secondary hover:text-ink-primary'
            )}
          >
            <span
              className={cn(
                'relative flex items-center justify-center w-8 h-6 rounded-lg transition-colors',
                (sheetOpen || extraItems.some((i) => i.id === activeId)) && accentBgClass
              )}
            >
              <MoreHorizontal className="w-4 h-4" />
            </span>
            <span className="mt-0.5 truncate">Menu</span>
          </button>
        </div>
      </nav>

      {/* Bottom Sheet for extra tabs + Return Home + Logout */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => setSheetOpen(false)}
          />
          <div className="relative z-10 bg-white rounded-t-3xl border-t border-slate-200 p-5 pb-8 shadow-2xl space-y-4 max-h-[80vh] overflow-y-auto animate-fade-in">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                Menu Lainnya
              </span>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Tutup menu"
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {extraItems.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {extraItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelect(item.id);
                        setSheetOpen(false);
                      }}
                      className={cn(
                        'flex items-center justify-between gap-2 p-3 rounded-xl border text-xs font-semibold text-left transition-colors',
                        active
                          ? cn(accentBgClass, accentClass, 'border-current/20')
                          : 'bg-slate-50 border-slate-200/80 text-ink-primary hover:bg-slate-100'
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <Link
                to="/"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-ink-primary hover:bg-slate-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Ke Beranda BeliIn</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSheetOpen(false);
                  onLogout();
                }}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar Akun</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
