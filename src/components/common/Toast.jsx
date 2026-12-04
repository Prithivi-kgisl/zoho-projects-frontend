import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const TOAST_EVENT = 'projecthub:toast';
const MAX_VISIBLE_TOASTS = 4;

const DEFAULT_DURATIONS = {
  success: 3000,
  info: 3500,
  warning: 5500,
  error: 8000,
};

const dispatchToast = (type, message, duration) => {
  if (!message) return;
  const normalized = String(message).trim();
  if (!normalized) return;
  window.dispatchEvent(
    new CustomEvent(TOAST_EVENT, {
      detail: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        type,
        message: normalized,
        duration: duration ?? DEFAULT_DURATIONS[type] ?? 4000,
      },
    })
  );
};

export const toast = {
  success: (msg, duration) => dispatchToast('success', msg, duration),
  error: (msg, duration) => dispatchToast('error', msg, duration),
  warning: (msg, duration) => dispatchToast('warning', msg, duration),
  info: (msg, duration) => dispatchToast('info', msg, duration),
};

export const notify = toast;

export const ToastContainer = () => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const removeToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const handler = (e) => {
      const item = e.detail;
      if (!item) return;

      setToasts((prev) => {
        // Deduplicate identical active type+message notifications
        const existing = prev.find((t) => t.type === item.type && t.message === item.message);
        if (existing) {
          const oldTimer = timersRef.current.get(existing.id);
          if (oldTimer) {
            clearTimeout(oldTimer);
            timersRef.current.delete(existing.id);
          }
          const filtered = prev.filter((t) => t.id !== existing.id);
          return [...filtered.slice(-(MAX_VISIBLE_TOASTS - 1)), item];
        }

        // Evict oldest timer if capped
        if (prev.length >= MAX_VISIBLE_TOASTS) {
          const evicted = prev[0];
          const oldTimer = timersRef.current.get(evicted.id);
          if (oldTimer) {
            clearTimeout(oldTimer);
            timersRef.current.delete(evicted.id);
          }
        }
        return [...prev.slice(-(MAX_VISIBLE_TOASTS - 1)), item];
      });

      if (item.duration > 0) {
        const t = setTimeout(() => removeToast(item.id), item.duration);
        timersRef.current.set(item.id, t);
      }
    };

    window.addEventListener(TOAST_EVENT, handler);
    return () => {
      window.removeEventListener(TOAST_EVENT, handler);
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
    };
  }, [removeToast]);

  if (toasts.length === 0) return null;

  const styleMap = {
    success: {
      wrap: 'bg-emerald-50 border-emerald-200 text-emerald-950',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
    },
    error: {
      wrap: 'bg-rose-50 border-rose-200 text-rose-950',
      icon: <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />,
    },
    warning: {
      wrap: 'bg-amber-50 border-amber-200 text-amber-950',
      icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />,
    },
    info: {
      wrap: 'bg-sky-50 border-sky-200 text-sky-950',
      icon: <Info className="w-4 h-4 text-sky-600 shrink-0" />,
    },
  };

  return createPortal(
    <div
      className="fixed top-16 right-4 z-[1500] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-full pointer-events-none"
      role="region"
      aria-label="Notifications"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const s = styleMap[t.type] || styleMap.info;
        return (
          <div
            key={t.id}
            role="alert"
            className={`pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-lg text-xs transition-all animate-in fade-in slide-in-from-right-4 duration-150 ${s.wrap}`}
          >
            <div className="mt-0.5">{s.icon}</div>
            <div className="flex-1 leading-relaxed font-medium break-words">{t.message}</div>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              aria-label="Close notification"
              title="Close"
              className="p-1 -m-1 rounded text-slate-400 hover:text-slate-700 hover:bg-black/5 transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body
  );
};
