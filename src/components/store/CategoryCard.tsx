import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCatalogue } from '../../context/CatalogueContext';
import { trackEvent } from '../../services/analyticsService';
import type { CategoryInfo } from '../../types/store';
import styles from './CategoryCard.module.css';

export function CategoryCard({ category }: { category: CategoryInfo }) {
  const { getCategoryProductCount } = useCatalogue();
  const count = getCategoryProductCount(category.slug);

  return (
    <Link
      to={`/category/${category.slug}`}
      className={styles.card}
      onClick={() => trackEvent('category_select', { category: category.slug })}
    >
      <div className={styles.media}>
        <img
          src={category.image}
          alt={`${category.name} collection`}
          className={styles.img}
          loading="lazy"
          width={400}
          height={300}
        />
        <span className={styles.countPill}>{count} items</span>
      </div>
      <div className={styles.body}>
        <h3 className={styles.name}>{category.name}</h3>
        <span className={styles.arrow} aria-hidden="true">
          <ArrowRight size={15} />
        </span>
      </div>
    </Link>
  );
}
