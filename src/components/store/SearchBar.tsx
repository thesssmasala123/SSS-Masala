import { Search, X } from 'lucide-react';
import { useId, type FormEvent } from 'react';
import styles from './SearchBar.module.css';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: (value: string) => void;
  onClear?: () => void;
  placeholder?: string;
  label?: string;
  compact?: boolean;
}

export function SearchBar({
  value,
  onChange,
  onSubmit,
  onClear,
  placeholder = 'Search masalas, spices, pickles...',
  label = 'Search products',
  compact = false,
}: SearchBarProps) {
  const inputId = useId();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit?.(value);
  };

  return (
    <form
      role="search"
      className={`${styles.form} ${compact ? styles.compact : ''}`}
      onSubmit={handleSubmit}
    >
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <Search size={16} className={styles.icon} aria-hidden="true" />
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={styles.input}
      />
      {value && (
        <button
          type="button"
          className={styles.clearBtn}
          onClick={() => {
            onChange('');
            onClear?.();
          }}
          aria-label="Clear search"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
      <button type="submit" className={styles.submitBtn}>
        Go
      </button>
    </form>
  );
}
