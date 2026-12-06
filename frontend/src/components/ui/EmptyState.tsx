import React from 'react';
import { cn } from './cn';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Consistent empty-state card used across catalog, cart, orders, and seller panels.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className,
}) => {
  return (
    <div
      className={cn(
        'bg-white rounded-3xl border border-slate-200/80 shadow-card p-10 sm:p-14 text-center space-y-3',
        className
      )}
    >
      {icon && (
        <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto">
          {icon}
        </div>
      )}
      <h3 className="text-base font-bold text-ink-primary">{title}</h3>
      {description && (
        <p className="text-xs text-ink-secondary max-w-sm mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
};
