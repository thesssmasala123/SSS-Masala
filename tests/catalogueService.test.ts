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
  it('exposes all 4 categories and all 17 user products', () => {
    expect(getAllCategories()).toHaveLength(4);
    expect(getAllProducts()).toHaveLength(17);
    expect(getCategoryBySlug('spice-powders')?.name).toBe('Spice Powders');
    expect(getCategoryBySlug('masalas')?.name).toBe('Masalas & Podis');
    expect(getCategoryBySlug('batters-pastes')?.name).toBe('Pastes & Batters');
    expect(getCategoryBySlug('pickles')?.name).toBe('Pickles');
    expect(getCategoryBySlug('unknown')).toBeUndefined();
  });

  it('finds products by search term across name, category, tags, and ingredients', () => {
    const chilliOnly = queryProducts({ query: 'chilli powder' });
    expect(chilliOnly).toHaveLength(1);
    expect(chilliOnly[0].slug).toBe('mirchi-powder');

    const turmericOnly = queryProducts({ query: 'turmeric powder' });
    expect(turmericOnly).toHaveLength(1);
    expect(turmericOnly[0].slug).toBe('turmeric-powder');

    const mangoOnly = queryProducts({ query: 'mango pickle' });
    expect(mangoOnly).toHaveLength(1);
    expect(mangoOnly[0].slug).toBe('mango-pickle');

    const gingerPasteOnly = queryProducts({ query: 'ginger garlic paste' });
    expect(gingerPasteOnly).toHaveLength(1);
    expect(gingerPasteOnly[0].slug).toBe('ginger-garlic-paste');

    expect(
      queryProducts({ query: 'ground nut' }).some((p) => p.slug === 'groundnut-seeds-powder'),
    ).toBe(true);
    expect(
      queryProducts({ query: 'pappula' }).some((p) => p.slug === 'pappula-talimpu-powder'),
    ).toBe(true);
    expect(
      queryProducts({ query: 'chicken pickle' }).some((p) => p.slug === 'chicken-pickle'),
    ).toBe(true);
    expect(queryProducts({ query: 'nonexistent-spice-xyz' })).toHaveLength(0);
  });

  it('filters by category and price range accurately', () => {
    const battersAndPastes = queryProducts({
      category: 'batters-pastes',
      priceRange: 'under-150',
    });
    expect(battersAndPastes).toHaveLength(3);
    expect(
      battersAndPastes.every((p) => p.categorySlug === 'batters-pastes' && p.price < 150),
    ).toBe(true);

    const chickenPickle = queryProducts({
      category: 'pickles',
      priceRange: 'above-300',
    });
    expect(chickenPickle).toHaveLength(1);
    expect(chickenPickle[0].slug).toBe('chicken-pickle');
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
    const chicken = getProductBySlug('chicken-pickle');
    expect(chicken).toBeDefined();
    if (!chicken) return;

    const related = getRelatedProducts(chicken, 4);
    expect(related).toHaveLength(4);
    expect(related.every((item) => item.id !== chicken.id)).toBe(true);
    expect(getProductBySlug('missing-slug')).toBeUndefined();
  });
});
