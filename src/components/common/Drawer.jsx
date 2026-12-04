import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useOverlayDismiss } from './useOverlayDismiss';

export const Drawer = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  width = 'max-w-xl',
  hasUnsavedChanges = false,
}) => {
  const attemptClose = useOverlayDismiss({ isOpen, onClose, hasUnsavedChanges });

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[1300] overflow-hidden" role="dialog" aria-modal="true">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm transition-opacity"
        onClick={attemptClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div
          className={`w-screen ${width} bg-white shadow-2xl border-l border-slate-200 flex flex-col h-full transform transition ease-in-out duration-300`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Shared Sticky Header */}
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 bg-slate-50/95 backdrop-blur-sm shrink-0">
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-800 truncate">{title}</h3>
              {subtitle && (
                <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>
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

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        </div>
      </div>
    </div>,
    document.body
  );
};
