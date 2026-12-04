import { useEffect, useRef, useCallback } from 'react';
import { confirmDialog } from './ConfirmDialog';

/**
 * Shared close / unsaved-changes / focus-restoration hook for Modal and Drawer.
 * Keeps the open/close effect keyed strictly on [isOpen] so parent re-renders
 * (from typing into controlled inputs) never trigger cleanup focus stealing.
 */
export const useOverlayDismiss = ({ isOpen, onClose, hasUnsavedChanges }) => {
  const triggerRef = useRef(null);
  const isConfirmingRef = useRef(false);

  const attemptClose = useCallback(async () => {
    if (isConfirmingRef.current) return;
    if (hasUnsavedChanges) {
      isConfirmingRef.current = true;
      try {
        const confirmed = await confirmDialog({
          title: 'Unsaved Changes',
          message: 'You have unsaved changes. Discard them and close?',
          confirmText: 'Discard Changes',
          cancelText: 'Keep Editing',
          variant: 'warning',
        });
        if (!confirmed) return;
      } finally {
        isConfirmingRef.current = false;
      }
    }
    onClose?.();
  }, [hasUnsavedChanges, onClose]);

  const attemptCloseRef = useRef(attemptClose);
  attemptCloseRef.current = attemptClose;

  useEffect(() => {
    if (!isOpen) return undefined;

    triggerRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        attemptCloseRef.current?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
        try {
          triggerRef.current.focus();
        } catch {
          // ignore if unmounted
        }
      }
    };
  }, [isOpen]);

  return attemptClose;
};
