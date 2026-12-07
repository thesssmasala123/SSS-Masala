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
      </div>
      <div className={styles.body}>
        <div className={styles.metaRow}>
          <span className={styles.countText}>{count} Kitchen Staples</span>
          <span className={styles.arrow} aria-hidden="true">
            <ArrowRight size={15} />
          </span>
        </div>
        <h3 className={styles.name}>{category.name}</h3>
        <p className={styles.desc}>{category.shortDescription}</p>
      </div>
    </Link>
  );
}
