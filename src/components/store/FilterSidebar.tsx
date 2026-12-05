import { getAllCategories } from '../../services/catalogueService';
import type { PriceRangeKey } from '../../types/store';
import styles from './FilterSidebar.module.css';

interface FilterSidebarProps {
  selectedCategory: string;
  selectedPriceRange: PriceRangeKey;
  onlySaved: boolean;
  wishlistCount: number;
  onCategoryChange: (slug: string) => void;
  onPriceRangeChange: (range: PriceRangeKey) => void;
  onSavedToggle: (onlySaved: boolean) => void;
  onReset: () => void;
}

const PRICE_OPTIONS: { value: PriceRangeKey; label: string }[] = [
  { value: 'all', label: 'All prices' },
  { value: 'under-150', label: 'Under ₹150' },
  { value: '150-300', label: '₹150 – ₹300' },
  { value: 'above-300', label: 'Above ₹300' },
];

export function FilterSidebar({
  selectedCategory,
  selectedPriceRange,
  onlySaved,
  wishlistCount,
  onCategoryChange,
  onPriceRangeChange,
  onSavedToggle,
  onReset,
}: FilterSidebarProps) {
  const categories = getAllCategories();
  const hasFilters = selectedCategory !== 'all' || selectedPriceRange !== 'all' || onlySaved;

  return (
    <aside className={styles.panel} aria-label="Product filters">
      <div className={styles.header}>
        <h2 className={styles.title}>Filters</h2>
        {hasFilters && (
          <button type="button" className={styles.resetBtn} onClick={onReset}>
            Clear all
          </button>
        )}
      </div>

      <div>
        <h3 className={styles.groupTitle}>Category</h3>
        <div className={styles.optionList} role="radiogroup" aria-label="Filter by category">
          <label className={styles.optionLabel}>
            <input
              type="radio"
              name="shop-category"
              value="all"
              checked={selectedCategory === 'all'}
              onChange={() => onCategoryChange('all')}
            />
            <span>All Categories</span>
          </label>
          {categories.map((cat) => (
            <label key={cat.slug} className={styles.optionLabel}>
              <input
                type="radio"
                name="shop-category"
                value={cat.slug}
                checked={selectedCategory === cat.slug}
                onChange={() => onCategoryChange(cat.slug)}
              />
              <span>{cat.name}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className={styles.groupTitle}>Price Range (INR)</h3>
        <div className={styles.optionList} role="radiogroup" aria-label="Filter by price range">
          {PRICE_OPTIONS.map((opt) => (
            <label key={opt.value} className={styles.optionLabel}>
              <input
                type="radio"
                name="shop-price"
                value={opt.value}
                checked={selectedPriceRange === opt.value}
                onChange={() => onPriceRangeChange(opt.value)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className={styles.groupTitle}>Saved Items</h3>
        <label className={styles.optionLabel}>
          <input
            type="checkbox"
            checked={onlySaved}
            onChange={(e) => onSavedToggle(e.target.checked)}
          />
          <span>Wishlist only ({wishlistCount})</span>
        </label>
      </div>
    </aside>
  );
}
