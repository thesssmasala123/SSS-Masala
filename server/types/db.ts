export type UserRole = 'customer' | 'shop_staff' | 'admin';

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

export interface DbUser {
  userId: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  passwordHash: string;
  isActive: boolean;
  savedAddresses: SavedAddress[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  userId: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  savedAddresses: SavedAddress[];
  createdAt: string;
}

export type OrderStatus = 'received' | 'confirmed' | 'packed' | 'dispatched' | 'delivered' | 'cancelled';
