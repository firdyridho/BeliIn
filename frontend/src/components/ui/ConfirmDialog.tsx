import React from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'danger' | 'warning' | 'primary';
  isLoading?: boolean;
}

/**
 * Confirmation dialog built on Modal to replace native window.confirm() prompts.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = 'Ya, Lanjutkan',
  cancelText = 'Batal',
  tone = 'danger',
  isLoading = false,
}) => {
  const iconWrapperClass =
    tone === 'danger'
      ? 'bg-rose-50 text-rose-600'
      : tone === 'warning'
      ? 'bg-amber-50 text-amber-600'
      : 'bg-brand-50 text-brand-600';

  const confirmVariant =
    tone === 'danger' ? 'danger' : tone === 'warning' ? 'anterin' : 'primary';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      closeOnBackdrop={!isLoading}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            {cancelText}
          </Button>
          <Button
            variant={confirmVariant}
            size="sm"
            onClick={onConfirm}
            isLoading={isLoading}
          >
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-4">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconWrapperClass}`}
        >
          {tone === 'primary' ? (
            <Info className="w-5 h-5" />
          ) : (
            <AlertTriangle className="w-5 h-5" />
          )}
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-ink-primary">{title}</h4>
          <p className="text-xs text-ink-secondary leading-relaxed">{description}</p>
        </div>
      </div>
    </Modal>
  );
};
