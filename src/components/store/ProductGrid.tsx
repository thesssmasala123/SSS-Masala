import type { Product } from '../../types/store';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: Product[];
  mobileHorizontal?: boolean;
}

export function ProductGrid({ products, mobileHorizontal = false }: ProductGridProps) {
  return (
    <div
      className={
        mobileHorizontal ? 'product-grid product-grid-mobile-horizontal' : 'product-grid'
      }
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
