import { Link } from 'react-router-dom';
import { trackEvent } from '../../services/analyticsService';
import { getCategoryProductCount } from '../../services/catalogueService';
import type { CategoryInfo } from '../../types/store';
import styles from './CategoryCard.module.css';

export function CategoryCard({ category }: { category: CategoryInfo }) {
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
        <h3 className={styles.name}>{category.name}</h3>
        <p className={styles.meta}>{count} sample items</p>
      </div>
    </Link>
  );
}
