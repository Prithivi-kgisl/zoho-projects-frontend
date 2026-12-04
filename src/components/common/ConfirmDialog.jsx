import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Info, Trash2, X } from 'lucide-react';
import { Button } from './Button';

const CONFIRM_EVENT = 'projecthub:confirm';

/**
 * Promise-based custom confirmation dialog.
 * Usage:
 *   const ok = await confirmDialog({
 *     title: 'Delete item?',
 *     message: 'This action cannot be undone.',
 *     confirmText: 'Delete',
 *     variant: 'danger',
 *   });
 */
export const confirmDialog = (options) => {
  const normalized =
    typeof options === 'string'
      ? { message: options }
      : { ...(options || {}) };

  return new Promise((resolve) => {
    window.dispatchEvent(
      new CustomEvent(CONFIRM_EVENT, {
        detail: {
          title: normalized.title || 'Please Confirm',
          message: normalized.message || 'Are you sure you want to continue?',
          confirmText: normalized.confirmText || (normalized.variant === 'danger' ? 'Delete' : 'Confirm'),
          cancelText: normalized.cancelText || 'Cancel',
          variant: normalized.variant || 'danger',
          resolve,
        },
      })
    );
  });
};

export const useConfirm = () => {
  return { confirm: confirmDialog };
};

export const ConfirmDialogHost = () => {
  const [queue, setQueue] = useState([]);
  const active = queue[0] || null;
  const activeRef = useRef(active);
  activeRef.current = active;

  const finish = useCallback((result) => {
    setQueue((prev) => {
      if (prev.length === 0) return prev;
      const [current, ...rest] = prev;
      try {
        current.resolve(Boolean(result));
      } catch {
        // ignore double resolve
      }
      return rest;
    });
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (!e.detail) return;
      setQueue((prev) => [...prev, e.detail]);
    };
    window.addEventListener(CONFIRM_EVENT, handler);
    return () => {
      window.removeEventListener(CONFIRM_EVENT, handler);
    };
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    const handleKeyDown = (e) => {
      if (!activeRef.current) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') {
          e.stopImmediatePropagation();
        }
        finish(false);
      }
    };
    // Capture phase ensures Escape closes the confirmation dialog without closing underlying modals.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [Boolean(active), finish]);

  if (!active) return null;

  const variantConfig = {
    danger: {
      iconWrap: 'bg-rose-50 text-rose-600 border-rose-200',
      icon: <Trash2 className="w-4 h-4" />,
      confirmClass: 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600 focus:ring-rose-500',
    },
    warning: {
      iconWrap: 'bg-amber-50 text-amber-600 border-amber-200',
      icon: <AlertTriangle className="w-4 h-4" />,
      confirmClass: 'bg-amber-600 hover:bg-amber-700 text-white border-amber-600 focus:ring-amber-500',
    },
    primary: {
      iconWrap: 'bg-brand-50 text-brand-600 border-brand-200',
      icon: <Info className="w-4 h-4" />,
      confirmClass: 'bg-brand-600 hover:bg-brand-700 text-white border-brand-600 focus:ring-brand-500',
    },
  };

  const v = variantConfig[active.variant] || variantConfig.danger;

  return createPortal(
    <div
      className="fixed inset-0 z-[1400] overflow-y-auto"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-message"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"
        onClick={() => finish(false)}
      />

      <div className="flex min-h-full items-center justify-center p-4">
        <div
          className="relative w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-left"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${v.iconWrap}`}>
                {v.icon}
              </div>
              <div className="min-w-0 pt-0.5">
                <h3
                  id="confirm-dialog-title"
                  className="text-sm font-semibold text-slate-900 leading-5"
                >
                  {active.title}
                </h3>
                <p
                  id="confirm-dialog-message"
                  className="mt-1.5 text-xs text-slate-600 leading-relaxed whitespace-pre-line break-words"
                >
                  {active.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => finish(false)}
              aria-label="Close confirmation dialog"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => finish(false)}
            >
              {active.cancelText}
            </Button>
            <Button
              type="button"
              size="sm"
              className={v.confirmClass}
              onClick={() => finish(true)}
            >
              {active.confirmText}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
