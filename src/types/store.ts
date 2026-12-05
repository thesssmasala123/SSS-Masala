export type CategorySlug =
  | 'masalas'
  | 'spice-powders'
  | 'whole-spices'
  | 'pickles'
  | 'combo-packs';

export type StockStatus = 'sample_in_stock' | 'sample_limited';

export interface ProductVariant {
  label: string;
  price: number;
  mrp?: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: string;
  categorySlug: CategorySlug;
  subcategory?: string;
  description: string;
  ingredients: string[];
  allergenNote?: string;
  price: number;
  mrp?: number;
  packSize: string;
  variants?: ProductVariant[];
  image: string;
  gallery: string[];
  featured: boolean;
  bestSeller: boolean;
  stockStatus: StockStatus;
  storage: string;
  tags: string[];
}

export interface CategoryInfo {
  slug: CategorySlug;
  name: string;
  shortDescription: string;
  intro: string;
  image: string;
  filterLabel: string;
  subcategories: string[];
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
}

export interface CheckoutFormData {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface DemoOrder {
  referenceId: string;
  createdAt: string;
  customer: CheckoutFormData;
  items: CartItem[];
  subtotal: number;
  shippingEstimate: number;
  totalEstimate: number;
  isDemoOrder: true;
}

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';

export type PriceRangeKey = 'all' | 'under-150' | '150-300' | 'above-300';
