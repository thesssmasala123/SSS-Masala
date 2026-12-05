import { X } from 'lucide-react';
import { useRef } from 'react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { PriceRangeKey } from '../../types/store';
import { Button } from '../ui/Button';
import { FilterSidebar } from './FilterSidebar';
import styles from './FilterDrawer.module.css';

interface FilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCategory: string;
  selectedPriceRange: PriceRangeKey;
  onlySaved: boolean;
  wishlistCount: number;
  resultCount: number;
  onCategoryChange: (slug: string) => void;
  onPriceRangeChange: (range: PriceRangeKey) => void;
  onSavedToggle: (onlySaved: boolean) => void;
  onReset: () => void;
}

export function FilterDrawer({
  isOpen,
  onClose,
  resultCount,
  ...filterProps
}: FilterDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(isOpen, drawerRef, onClose);

  if (!isOpen) return null;

  return (
    <div
      className={styles.backdrop}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={drawerRef}
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-label="Filter products"
      >
        <div className={styles.header}>
          <h2>Filter Catalogue</h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close filters"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <FilterSidebar {...filterProps} />

        <Button fullWidth onClick={onClose}>
          Show {resultCount} {resultCount === 1 ? 'Product' : 'Products'}
        </Button>
      </div>
    </div>
  );
}
