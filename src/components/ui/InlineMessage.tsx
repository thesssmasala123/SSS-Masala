import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './InlineMessage.module.css';

interface InlineMessageProps {
  tone?: 'info' | 'warning' | 'success' | 'error';
  title?: string;
  children: ReactNode;
  className?: string;
}

export function InlineMessage({
  tone = 'info',
  title,
  children,
  className = '',
}: InlineMessageProps) {
  const Icon =
    tone === 'warning'
      ? AlertTriangle
      : tone === 'success'
        ? CheckCircle2
        : tone === 'error'
          ? ShieldAlert
          : Info;

  return (
    <div
      className={`${styles.banner} ${styles[tone]} ${className}`}
      role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}
    >
      <Icon size={18} className={styles.icon} aria-hidden="true" />
      <div className={styles.body}>
        {title && <p className={styles.title}>{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
