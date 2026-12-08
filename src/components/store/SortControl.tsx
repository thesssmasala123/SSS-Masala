import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { SortOption } from '../../types/store';
import styles from './SortControl.module.css';

interface SortControlProps {
  value: SortOption;
  onChange: (nextSort: SortOption) => void;
}

const SORT_OPTIONS: ReadonlyArray<{ value: SortOption; label: string }> = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name: A to Z' },
];

export function SortControl({ value, onChange }: SortControlProps) {
  const triggerId = useId();
  const labelId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedIdx = Math.max(
    0,
    SORT_OPTIONS.findIndex((opt) => opt.value === value),
  );
  const selectedOption = SORT_OPTIONS[selectedIdx];

  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const openAndFocus = (index: number) => {
    setIsOpen(true);
    window.requestAnimationFrame(() => {
      optionRefs.current[index]?.focus();
    });
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openAndFocus(selectedIdx);
    }
  };

  const handleOptionKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (idx + 1) % SORT_OPTIONS.length;
      optionRefs.current[next]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = (idx - 1 + SORT_OPTIONS.length) % SORT_OPTIONS.length;
      optionRefs.current[prev]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      optionRefs.current[SORT_OPTIONS.length - 1]?.focus();
    }
  };

  const handleSelect = (nextValue: SortOption) => {
    onChange(nextValue);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div ref={wrapRef} className={styles.wrap}>
      <label id={labelId} htmlFor={triggerId} className={styles.label}>
        Sort by
      </label>
      <div className={styles.dropdown}>
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          className={`${styles.trigger} ${isOpen ? styles.triggerOpen : ''}`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-labelledby={`${labelId} ${triggerId}`}
          onClick={() => setIsOpen((prev) => !prev)}
          onKeyDown={handleTriggerKeyDown}
        >
          <span className={styles.triggerText}>{selectedOption.label}</span>
          <ChevronDown
            size={16}
            className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}
            aria-hidden="true"
          />
        </button>

        {isOpen && (
          <div className={styles.menu} role="listbox" aria-labelledby={labelId}>
            {SORT_OPTIONS.map((opt, idx) => {
              const isSelected = opt.value === selectedOption.value;
              return (
                <button
                  key={opt.value}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`${styles.option} ${isSelected ? styles.optionActive : ''}`}
                  onClick={() => handleSelect(opt.value)}
                  onKeyDown={(e) => handleOptionKeyDown(e, idx)}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <Check size={15} className={styles.checkIcon} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
