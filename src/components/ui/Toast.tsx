import { CheckCircle2, Info, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import styles from './Toast.module.css';

export function ToastRegion() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className={styles.toastContainer} aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => {
        const toneClass =
          toast.tone === 'info'
            ? styles.toastInfo
            : toast.tone === 'warning'
              ? styles.toastWarning
              : '';
        return (
          <div key={toast.id} className={`${styles.toast} ${toneClass}`} role="status">
            <div className={styles.toastContent}>
              {toast.tone === 'info' ? (
                <Info size={18} aria-hidden="true" />
              ) : (
                <CheckCircle2 size={18} aria-hidden="true" />
              )}
              <span>{toast.message}</span>
            </div>
            <div className={styles.toastActions}>
              {toast.actionLabel && toast.actionTo && (
                <Link
                  to={toast.actionTo}
                  className={styles.toastLink}
                  onClick={() => dismissToast(toast.id)}
                >
                  {toast.actionLabel}
                </Link>
              )}
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
