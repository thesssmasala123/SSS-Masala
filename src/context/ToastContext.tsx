import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export interface ToastMessage {
  id: number;
  message: string;
  actionLabel?: string;
  actionTo?: string;
  tone?: 'success' | 'info' | 'warning';
}

interface ToastContextValue {
  toasts: ToastMessage[];
  showToast: (
    message: string,
    options?: { actionLabel?: string; actionTo?: string; tone?: 'success' | 'info' | 'warning' },
  ) => void;
  dismissToast: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      options?: { actionLabel?: string; actionTo?: string; tone?: 'success' | 'info' | 'warning' },
    ) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id,
          message,
          actionLabel: options?.actionLabel,
          actionTo: options?.actionTo,
          tone: options?.tone ?? 'success',
        },
      ]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast],
  );

  const value = useMemo(
    () => ({ toasts, showToast, dismissToast }),
    [toasts, showToast, dismissToast],
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
