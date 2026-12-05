import fs from 'node:fs';
import path from 'node:path';

export interface ServerVariant {
  label: string;
  price: number;
  mrp?: number;
}

export interface ServerProduct {
  id: string;
  slug: string;
  name: string;
  category: string;
  categorySlug: string;
  subcategory?: string;
  description: string;
  ingredients: string[];
  allergenNote?: string;
  price: number;
  mrp?: number;
  packSize: string;
  variants?: ServerVariant[];
  image: string;
  gallery: string[];
  featured: boolean;
  bestSeller: boolean;
  stockStatus: string;
  storage: string;
  tags: string[];
}

export interface ServerCategory {
  slug: string;
  name: string;
  shortDescription: string;
  intro: string;
  image: string;
  filterLabel: string;
  subcategories: string[];
}

export function loadLocalCategories(): ServerCategory[] {
  const filePath = path.resolve(process.cwd(), 'src/data/categories.json');
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as ServerCategory[];
}

export function loadLocalProducts(): ServerProduct[] {
  const filePath = path.resolve(process.cwd(), 'src/data/products.json');
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as ServerProduct[];
}
