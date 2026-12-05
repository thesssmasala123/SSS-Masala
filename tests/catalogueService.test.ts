import { describe, expect, it } from 'vitest';
import {
  getAllCategories,
  getAllProducts,
  getCategoryBySlug,
  getProductBySlug,
  getRelatedProducts,
  queryProducts,
} from '../src/services/catalogueService';

describe('catalogueService', () => {
  it('exposes all 5 categories and 26 sample products from PRD Section 9', () => {
    expect(getAllCategories()).toHaveLength(5);
    expect(getAllProducts()).toHaveLength(26);
    expect(getCategoryBySlug('masalas')?.name).toBe('Masalas');
    expect(getCategoryBySlug('pickles')?.name).toBe('Pickles');
    expect(getCategoryBySlug('unknown')).toBeUndefined();
  });

  it('finds products by search term across name, category, and ingredients', () => {
    const mangoResults = queryProducts({ query: 'mango pickle' });
    expect(mangoResults.some((p) => p.slug === 'mango-pickle')).toBe(true);

    const cardResults = queryProducts({ query: 'cardamom' });
    expect(cardResults.some((p) => p.slug === 'green-cardamom')).toBe(true);
    expect(cardResults.some((p) => p.slug === 'garam-masala')).toBe(true);

    expect(queryProducts({ query: 'nonexistent-spice-xyz' })).toHaveLength(0);
  });

  it('filters by category and price range accurately', () => {
    const budgetSpices = queryProducts({
      category: 'whole-spices',
      priceRange: 'under-150',
    });
    expect(budgetSpices.length).toBeGreaterThan(0);
    expect(budgetSpices.every((p) => p.categorySlug === 'whole-spices' && p.price < 150)).toBe(true);

    const premiumCombos = queryProducts({
      category: 'combo-packs',
      priceRange: 'above-300',
    });
    expect(premiumCombos).toHaveLength(3);
  });

  it('sorts products by price low-to-high and high-to-low', () => {
    const asc = queryProducts({ sort: 'price-asc' });
    for (let i = 1; i < asc.length; i += 1) {
      expect(asc[i].price).toBeGreaterThanOrEqual(asc[i - 1].price);
    }

    const desc = queryProducts({ sort: 'price-desc' });
    for (let i = 1; i < desc.length; i += 1) {
      expect(desc[i].price).toBeLessThanOrEqual(desc[i - 1].price);
    }
  });

  it('looks up individual product slugs and returns related items excluding current item', () => {
    const mango = getProductBySlug('mango-pickle');
    expect(mango).toBeDefined();
    if (!mango) return;

    const related = getRelatedProducts(mango, 4);
    expect(related).toHaveLength(4);
    expect(related.every((item) => item.id !== mango.id)).toBe(true);
    expect(getProductBySlug('missing-slug')).toBeUndefined();
  });
});
