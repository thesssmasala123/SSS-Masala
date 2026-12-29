import { PackageX } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { ProductGrid } from '../components/store/ProductGrid';
import { SortControl } from '../components/store/SortControl';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useCatalogue } from '../context/CatalogueContext';
import { SITE_CONFIG } from '../config/site';
import { usePageMeta } from '../hooks/usePageMeta';
import type { SortOption } from '../types/store';
import styles from './CategoryPage.module.css';

export function CategoryPage() {
  const { categorySlug = '' } = useParams<{ categorySlug: string }>();
  const { getCategoryBySlug, queryProducts } = useCatalogue();
  const category = getCategoryBySlug(categorySlug);

  const [selectedSub, setSelectedSub] = useState('all');
  const [sort, setSort] = useState<SortOption>('featured');

  useEffect(() => {
    setSelectedSub('all');
    setSort('featured');
  }, [categorySlug]);

  usePageMeta({
    title: category ? category.name : 'Category Not Found',
    description:
      category?.shortDescription ??
      'Requested spice or pickle category could not be found in THE SSS MASALA & KIRANA catalogue.',
    canonicalPath: category ? `/category/${category.slug}` : undefined,
    image: category?.image,
    noIndex: !category,
    jsonLd: category
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: category.name,
            description: category.shortDescription,
            url: `${SITE_CONFIG.siteUrl}/category/${category.slug}`,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_CONFIG.siteUrl}/` },
              {
                '@type': 'ListItem',
                position: 2,
                name: category.name,
                item: `${SITE_CONFIG.siteUrl}/category/${category.slug}`,
              },
            ],
          },
        ]
      : undefined,
  });

  const products = useMemo(() => {
    if (!category) return [];
    return queryProducts({
      category: category.slug,
      subcategory: selectedSub,
      sort,
    });
  }, [category, selectedSub, sort, queryProducts]);

  if (!category) {
    return (
      <div className="container section">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Category Not Found' }]} />
        <EmptyState
          icon={<PackageX size={28} />}
          title="Category not available"
          description="We could not find that product category in the current sample storefront."
          actions={
            <>
              <Button to="/shop">Browse All Products</Button>
              <Button to="/" variant="secondary">
                Return Home
              </Button>
            </>
          }
        />
      </div>
    );
  }

  return (
    <div className="container section">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Shop', to: '/shop' },
          { label: category.name },
        ]}
      />

      <div className={styles.banner}>
        <div>
          <h1 className={styles.title}>{category.name}</h1>
          <p className={styles.intro}>{category.intro}</p>
        </div>
        <div className={styles.media}>
          <img
            src={category.image}
            alt={`${category.name} sample category`}
            width={480}
            height={360}
          />
        </div>
      </div>

      <div className={styles.controls}>
        <div className={styles.chips} role="group" aria-label={`Filter ${category.name} by ${category.filterLabel}`}>
          <button
            type="button"
            className={`${styles.chipBtn} ${selectedSub === 'all' ? styles.chipActive : ''}`}
            onClick={() => setSelectedSub('all')}
          >
            All {category.name}
          </button>
          {category.subcategories.map((sub) => (
            <button
              key={sub}
              type="button"
              className={`${styles.chipBtn} ${selectedSub === sub ? styles.chipActive : ''}`}
              onClick={() => setSelectedSub(sub)}
            >
              {sub}
            </button>
          ))}
        </div>

        <SortControl value={sort} onChange={setSort} />
      </div>

      {products.length === 0 ? (
        <EmptyState
          icon={<PackageX size={28} />}
          title="No items match this filter"
          description="Try selecting All to see every sample item in this category."
          actions={<Button onClick={() => setSelectedSub('all')}>Reset Category Filter</Button>}
        />
      ) : (
        <ProductGrid products={products} />
      )}
    </div>
  );
}
