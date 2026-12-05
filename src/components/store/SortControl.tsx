import { useId } from 'react';
import type { SortOption } from '../../types/store';
import styles from './SortControl.module.css';

interface SortControlProps {
  value: SortOption;
  onChange: (nextSort: SortOption) => void;
}

export function SortControl({ value, onChange }: SortControlProps) {
  const selectId = useId();

  return (
    <div className={styles.wrap}>
      <label htmlFor={selectId} className={styles.label}>
        Sort by
      </label>
      <select
        id={selectId}
        value={value}
        onChange={(e) => onChange(e.target.value as SortOption)}
        className={styles.select}
      >
        <option value="featured">Featured</option>
        <option value="price-asc">Price: Low to High</option>
        <option value="price-desc">Price: High to Low</option>
        <option value="name-asc">Name: A to Z</option>
      </select>
    </div>
  );
}
