import React from 'react';
import { cn } from './cn';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

/**
 * Base animated skeleton block for loading placeholders.
 */
export const Skeleton: React.FC<SkeletonProps> = ({ className, ...props }) => {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-slate-200/80', className)}
      {...props}
    />
  );
};

/**
 * Product card skeleton matching ProductCard dimensions.
 */
export const ProductCardSkeleton: React.FC = () => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-card space-y-3">
      <Skeleton className="w-full aspect-square rounded-xl" />
      <div className="space-y-2 px-0.5">
        <Skeleton className="h-3 w-1/2 rounded-md" />
        <Skeleton className="h-4 w-5/6 rounded-md" />
        <div className="pt-2 flex items-center justify-between">
          <Skeleton className="h-5 w-1/3 rounded-md" />
          <Skeleton className="h-7 w-14 rounded-lg" />
        </div>
      </div>
    </div>
  );
};

/**
 * Order / SellerOrder card skeleton matching OrdersPage and SellerDashboardPage layouts.
 */
export const OrderCardSkeleton: React.FC = () => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-card space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <Skeleton className="w-9 h-9 rounded-xl" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-36 rounded-md" />
            <Skeleton className="h-3 w-24 rounded-md" />
          </div>
        </div>
        <Skeleton className="h-5 w-24 rounded-md" />
      </div>
      <Skeleton className="h-16 w-full rounded-xl" />
    </div>
  );
};
