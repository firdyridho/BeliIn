import React from 'react';
import { cn } from './cn';

interface BaseFieldProps {
  label?: string;
  error?: string;
  hint?: string;
  requiredMark?: boolean;
  containerClassName?: string;
}

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    BaseFieldProps {
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

const fieldBaseStyle =
  'w-full rounded-xl border bg-white text-sm sm:text-xs text-ink-primary placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed';

/**
 * Accessible form input with optional label, icon, hint, and inline validation error.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      hint,
      requiredMark,
      leftIcon,
      rightElement,
      className,
      containerClassName,
      id,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

    return (
      <div className={cn('space-y-1.5', containerClassName)}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-ink-primary"
          >
            {label}
            {requiredMark && <span className="text-rose-500 ml-0.5">*</span>}
          </label>
        )}

        <div className="relative">
          {leftIcon && (
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400">
              {leftIcon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            aria-invalid={!!error}
            className={cn(
              fieldBaseStyle,
              'py-2.5 px-3.5',
              leftIcon && 'pl-10',
              rightElement && 'pr-10',
              error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-200 hover:border-slate-300',
              className
            )}
            {...props}
          />

          {rightElement && (
            <span className="absolute inset-y-0 right-2.5 flex items-center">
              {rightElement}
            </span>
          )}
        </div>

        {error ? (
          <p className="text-[11px] font-medium text-rose-600">{error}</p>
        ) : hint ? (
          <p className="text-[11px] text-ink-secondary">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    BaseFieldProps {}

/**
 * Styled multi-line textarea matching Input design tokens.
 */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, requiredMark, className, containerClassName, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id || generatedId;

    return (
      <div className={cn('space-y-1.5', containerClassName)}>
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-xs font-semibold text-ink-primary"
          >
            {label}
            {requiredMark && <span className="text-rose-500 ml-0.5">*</span>}
          </label>
        )}

        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={!!error}
          className={cn(
            fieldBaseStyle,
            'p-3',
            error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-200 hover:border-slate-300',
            className
          )}
          {...props}
        />

        {error ? (
          <p className="text-[11px] font-medium text-rose-600">{error}</p>
        ) : hint ? (
          <p className="text-[11px] text-ink-secondary">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement>,
    BaseFieldProps {}

/**
 * Styled native select dropdown matching Input design tokens.
 */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, requiredMark, className, containerClassName, id, children, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;

    return (
      <div className={cn('space-y-1.5', containerClassName)}>
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-semibold text-ink-primary"
          >
            {label}
            {requiredMark && <span className="text-rose-500 ml-0.5">*</span>}
          </label>
        )}

        <select
          ref={ref}
          id={selectId}
          aria-invalid={!!error}
          className={cn(
            fieldBaseStyle,
            'py-2.5 px-3.5',
            error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-200 hover:border-slate-300',
            className
          )}
          {...props}
        >
          {children}
        </select>

        {error ? (
          <p className="text-[11px] font-medium text-rose-600">{error}</p>
        ) : hint ? (
          <p className="text-[11px] text-ink-secondary">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';
