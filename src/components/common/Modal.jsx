import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useOverlayDismiss } from './useOverlayDismiss';

export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
  hasUnsavedChanges = false,
}) => {
  const attemptClose = useOverlayDismiss({ isOpen, onClose, hasUnsavedChanges });

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[1300] overflow-y-auto" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm transition-opacity"
        onClick={attemptClose}
      />

      <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-4">
        <div
          className={`relative transform overflow-hidden rounded-xl bg-white text-left shadow-xl transition-all sm:my-8 w-full ${maxWidth} border border-slate-200 flex flex-col max-h-[90vh]`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Shared Sticky Header */}
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 bg-slate-50/95 backdrop-blur-sm shrink-0">
            <div className="min-w-0">
              <h3 className="text-base font-semibold leading-6 text-slate-800 truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="mt-0.5 text-xs text-slate-500 truncate">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={attemptClose}
              title="Close"
              aria-label="Close"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="px-5 py-5 overflow-y-auto flex-1">{children}</div>
        </div>
      </div>
    </div>,
    document.body
  );
};
