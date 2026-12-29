export type CategorySlug = string;

export type StockStatus = 'sample_in_stock' | 'sample_limited' | 'out_of_stock';

export type PaymentMethod = 'cod' | 'enquiry';

export type UserRole = 'customer' | 'shop_staff' | 'admin';

export type OrderStatus =
  | 'received'
  | 'confirmed'
  | 'packed'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone?: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface AuthUser {
  userId: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  savedAddresses: SavedAddress[];
  createdAt: string;
}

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

export interface OrderRecord {
  referenceId: string;
  userId?: string | null;
  createdAt: string;
  updatedAt?: string;
  expectedDeliveryDate?: string | null;
  expectedDeliveryTime?: string | null;
  statusHistory?: Partial<Record<OrderStatus, string>>;
  paymentMethod: PaymentMethod;
  status?: OrderStatus;
  persistedToDb?: boolean;
  customer: CheckoutFormData;
  items: CartItem[];
  subtotal: number;
  shippingEstimate: number;
  totalEstimate: number;
}

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';

export type PriceRangeKey = 'all' | 'under-150' | '150-300' | 'above-300';
