import {
  CheckSquare,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useState, type ChangeEvent } from 'react';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { InlineMessage } from '../components/ui/InlineMessage';
import { useCatalogue } from '../context/CatalogueContext';
import { useToast } from '../context/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import type { CategorySlug, Product, ProductVariant } from '../types/store';
import {
  CATEGORY_DEFAULT_IMAGE,
  STORE_IMAGE_PRESETS,
  generateSampleBulkCsv,
  parseBulkCsv,
  type CreateProductInput,
} from '../utils/catalogueBulk';
import { formatINR } from '../utils/formatCurrency';
import styles from './ShopAdminPage.module.css';

type AdminTab = 'bulk-sheet' | 'csv-import' | 'manage-variants';

interface DraftVariantRow {
  id: string;
  label: string;
  price: string;
  mrp: string;
}

interface DraftProductRow {
  rowId: string;
  name: string;
  categorySlug: CategorySlug;
  description: string;
  ingredientsText: string;
  image: string;
  featured: boolean;
  variants: DraftVariantRow[];
}

function createUid(prefix = 'id'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function createEmptyVariant(label = '250 g', price = '', mrp = ''): DraftVariantRow {
  return { id: createUid('var'), label, price, mrp };
}

function createEmptyDraftRow(categorySlug: CategorySlug = 'spice-powders'): DraftProductRow {
  return {
    rowId: createUid('row'),
    name: '',
    categorySlug,
    description: '',
    ingredientsText: '',
    image: CATEGORY_DEFAULT_IMAGE[categorySlug],
    featured: false,
    variants: [
      createEmptyVariant('250 g', '', ''),
      createEmptyVariant('500 g', '', ''),
    ],
  };
}

function toProductVariants(rows: DraftVariantRow[]): ProductVariant[] {
  return rows
    .filter((v) => v.label.trim() && Number(v.price) > 0)
    .map((v) => {
      const price = Math.round(Number(v.price));
      const mrpNum = v.mrp.trim() ? Math.round(Number(v.mrp)) : undefined;
      return mrpNum && mrpNum > price
        ? { label: v.label.trim(), price, mrp: mrpNum }
        : { label: v.label.trim(), price };
    });
}

function VariantRowsEditor({
  rows,
  contextLabel,
  onChange,
  onRemove,
}: {
  rows: DraftVariantRow[];
  contextLabel: string;
  onChange: (variantId: string, field: 'label' | 'price' | 'mrp', value: string) => void;
  onRemove: (variantId: string) => void;
}) {
  return (
    <div className={styles.variantRows}>
      {rows.map((variant, vIdx) => (
        <div key={variant.id} className={styles.variantRow}>
          <input
            className={styles.input}
            aria-label={`${contextLabel} variant ${vIdx + 1} pack size`}
            placeholder="Pack label (e.g. 250 g)"
            value={variant.label}
            onChange={(e) => onChange(variant.id, 'label', e.target.value)}
          />
          <input
            className={styles.input}
            type="number"
            min={1}
            aria-label={`${contextLabel} variant ${vIdx + 1} selling price`}
            placeholder="Price ₹"
            value={variant.price}
            onChange={(e) => onChange(variant.id, 'price', e.target.value)}
          />
          <input
            className={styles.input}
            type="number"
            min={0}
            aria-label={`${contextLabel} variant ${vIdx + 1} MRP`}
            placeholder="MRP ₹ (optional)"
            value={variant.mrp}
            onChange={(e) => onChange(variant.id, 'mrp', e.target.value)}
          />
          {rows.length > 1 && (
            <button
              type="button"
              className={styles.dangerIconBtn}
              onClick={() => onRemove(variant.id)}
              aria-label={`Remove ${contextLabel} variant ${variant.label || vIdx + 1}`}
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export function ShopAdminPage() {
  usePageMeta({
    title: 'Shop Manager — Bulk Products & Variants',
    description:
      'Add products in bulk, import CSV spreadsheets, and manage multi-pack variants for SSS Masala & Pickles.',
  });

  const {
    categories,
    products,
    dataSource,
    customProductCount,
    addBulkProducts,
    updateProductVariants,
    applyBulkVariants,
    deleteProduct,
    resetCustomCatalogue,
  } = useCatalogue();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>('bulk-sheet');
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Tab 1: Bulk Product Spreadsheet State
  const [draftRows, setDraftRows] = useState<DraftProductRow[]>(() => [
    createEmptyDraftRow('masalas'),
    createEmptyDraftRow('pickles'),
  ]);

  // Tab 2: CSV Bulk Import State
  const [csvText, setCsvText] = useState('');

  // Tab 3: Bulk Variants & Existing Catalog Manager State
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCatFilter, setCatalogCatFilter] = useState<string>('all');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [bulkVariantRows, setBulkVariantRows] = useState<DraftVariantRow[]>(() => [
    createEmptyVariant('1 kg Bulk Pack', '540', '610'),
  ]);
  const [bulkVariantMode, setBulkVariantMode] = useState<'append' | 'replace'>('append');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [inlineVariants, setInlineVariants] = useState<DraftVariantRow[]>([]);

  const totalVariantsCount = useMemo(
    () => products.reduce((sum, p) => sum + (p.variants?.length ?? 1), 0),
    [products],
  );

  // Parsed draft validation
  const validatedDrafts = useMemo(() => {
    const readyInputs: CreateProductInput[] = [];
    const incompleteRowNumbers: number[] = [];

    draftRows.forEach((row, idx) => {
      const variants = toProductVariants(row.variants);
      const hasName = row.name.trim().length > 0;
      if (!hasName && variants.length === 0 && !row.description.trim()) {
        return; // completely untouched blank row
      }
      if (!hasName || variants.length === 0) {
        incompleteRowNumbers.push(idx + 1);
        return;
      }

      readyInputs.push({
        name: row.name.trim(),
        categorySlug: row.categorySlug,
        description: row.description.trim() || undefined,
        ingredients: row.ingredientsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        image: row.image.trim() || CATEGORY_DEFAULT_IMAGE[row.categorySlug],
        featured: row.featured,
        packSize: variants[0].label,
        price: variants[0].price,
        mrp: variants[0].mrp,
        variants,
      });
    });

    return { readyInputs, incompleteRowNumbers };
  }, [draftRows]);

  // CSV live preview
  const csvParsedRows = useMemo(
    () => parseBulkCsv(csvText, categories),
    [csvText, categories],
  );
  const validCsvInputs = useMemo(
    () => csvParsedRows.flatMap((r) => (r.input ? [r.input] : [])),
    [csvParsedRows],
  );

  // Filtered products in Tab 3
  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (catalogCatFilter !== 'all' && p.categorySlug !== catalogCatFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    });
  }, [products, catalogSearch, catalogCatFilter]);

  /* ---------------- Tab 1 Handlers ---------------- */
  const updateDraftField = <K extends keyof DraftProductRow>(
    rowId: string,
    key: K,
    value: DraftProductRow[K],
  ) => {
    setDraftRows((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        if (key === 'categorySlug') {
          const nextCat = value as CategorySlug;
          const isUsingDefaultImg = Object.values(CATEGORY_DEFAULT_IMAGE).includes(row.image);
          return {
            ...row,
            categorySlug: nextCat,
            image: isUsingDefaultImg ? CATEGORY_DEFAULT_IMAGE[nextCat] : row.image,
          };
        }
        return { ...row, [key]: value };
      }),
    );
  };

  const updateDraftVariant = (
    rowId: string,
    variantId: string,
    field: 'label' | 'price' | 'mrp',
    value: string,
  ) => {
    setDraftRows((prev) =>
      prev.map((row) =>
        row.rowId === rowId
          ? {
              ...row,
              variants: row.variants.map((v) =>
                v.id === variantId ? { ...v, [field]: value } : v,
              ),
            }
          : row,
      ),
    );
  };

  const addVariantToDraftRow = (rowId: string) => {
    setDraftRows((prev) =>
      prev.map((row) =>
        row.rowId === rowId
          ? { ...row, variants: [...row.variants, createEmptyVariant('1 kg', '', '')] }
          : row,
      ),
    );
  };

  const removeVariantFromDraftRow = (rowId: string, variantId: string) => {
    setDraftRows((prev) =>
      prev.map((row) =>
        row.rowId === rowId && row.variants.length > 1
          ? { ...row, variants: row.variants.filter((v) => v.id !== variantId) }
          : row,
      ),
    );
  };

  const applyPackPresetToDraftRow = (rowId: string, presetLabels: string[]) => {
    setDraftRows((prev) =>
      prev.map((row) =>
        row.rowId === rowId
          ? {
              ...row,
              variants: presetLabels.map((label, idx) => ({
                id: createUid('var'),
                label,
                price: row.variants[idx]?.price ?? '',
                mrp: row.variants[idx]?.mrp ?? '',
              })),
            }
          : row,
      ),
    );
  };

  const handleLoadSampleRows = () => {
    setDraftRows([
      {
        rowId: createUid('row'),
        name: 'Garam Masala Powder',
        categorySlug: 'masalas',
        description:
          'Warm aromatic blend of roasted green cardamom, cinnamon, cloves, shahi jeera, and black pepper.',
        ingredientsText: 'Green Cardamom, Cinnamon, Cloves, Shahi Jeera, Black Pepper',
        image: '/images/products/biryani-masala.jpg',
        featured: true,
        variants: [
          createEmptyVariant('100 g', '145', '165'),
          createEmptyVariant('250 g', '320', '360'),
          createEmptyVariant('500 g', '610', '690'),
        ],
      },
      {
        rowId: createUid('row'),
        name: 'Gongura Pickle',
        categorySlug: 'pickles',
        description:
          'Traditional Andhra-style tangy red sorrel leaf pickle tempered with roasted garlic and mustard.',
        ingredientsText: 'Red Gongura Leaves, Chilli Powder, Garlic, Sesame Oil, Mustard',
        image: '/images/products/mango-pickle.jpg',
        featured: true,
        variants: [
          createEmptyVariant('250 g Glass Jar', '195', '220'),
          createEmptyVariant('500 g Glass Jar', '365', '410'),
          createEmptyVariant('1 kg Tub', '690', '760'),
        ],
      },
    ]);
    setStatusMessage({
      tone: 'info',
      text: 'Loaded 2 sample products with 3 variants each. Edit prices or click Publish to Store.',
    });
  };

  const handlePublishDraftRows = async () => {
    if (validatedDrafts.incompleteRowNumbers.length > 0) {
      setStatusMessage({
        tone: 'error',
        text: `Row(s) ${validatedDrafts.incompleteRowNumbers.join(', ')} need both a product name and at least one variant with a positive price.`,
      });
      return;
    }
    if (validatedDrafts.readyInputs.length === 0) {
      setStatusMessage({
        tone: 'error',
        text: 'Fill at least one product row (name + variant pack price) before publishing.',
      });
      return;
    }

    setIsSaving(true);
    const result = await addBulkProducts(validatedDrafts.readyInputs);
    setIsSaving(false);

    if (!result.ok) {
      setStatusMessage({
        tone: 'error',
        text: result.error ?? 'Failed to add bulk products.',
      });
      return;
    }

    const storageNote = result.persistedToDb
      ? 'and saved to MongoDB Atlas'
      : '(saved live to storefront & browser storage)';
    setStatusMessage({
      tone: 'success',
      text: `Published ${result.added.length} new product(s) with variants ${storageNote}.`,
    });
    showToast(`Added ${result.added.length} product(s) to the store!`);
    setDraftRows([createEmptyDraftRow('spice-powders')]);
  };

  /* ---------------- Tab 2 Handlers (CSV) ---------------- */
  const handleCsvFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleDownloadSampleCsv = () => {
    const csv = generateSampleBulkCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sss-masala-bulk-template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportValidCsv = async () => {
    if (validCsvInputs.length === 0) {
      setStatusMessage({
        tone: 'error',
        text: 'No valid CSV product rows found to import.',
      });
      return;
    }
    setIsSaving(true);
    const result = await addBulkProducts(validCsvInputs);
    setIsSaving(false);
    if (!result.ok) {
      setStatusMessage({
        tone: 'error',
        text: result.error ?? 'CSV import failed.',
      });
      return;
    }
    setStatusMessage({
      tone: 'success',
      text: `Imported ${result.added.length} product(s) from CSV ${
        result.persistedToDb ? 'into MongoDB Atlas' : 'into live store catalog'
      }.`,
    });
    showToast(`Imported ${result.added.length} products from CSV!`);
    setCsvText('');
  };

  /* ---------------- Tab 3 Handlers (Variants & Catalog) ---------------- */
  const toggleSelectProduct = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  };

  const handleSelectAllFiltered = () => {
    const allFilteredIds = filteredCatalog.map((p) => p.id);
    const everySelected =
      allFilteredIds.length > 0 && allFilteredIds.every((id) => selectedProductIds.includes(id));
    setSelectedProductIds(everySelected ? [] : allFilteredIds);
  };

  const handleApplyBulkVariants = async () => {
    const parsedVariants = toProductVariants(bulkVariantRows);
    if (selectedProductIds.length === 0) {
      setStatusMessage({
        tone: 'error',
        text: 'Check at least one product below to apply bulk variants.',
      });
      return;
    }
    if (parsedVariants.length === 0) {
      setStatusMessage({
        tone: 'error',
        text: 'Enter at least one variant pack label and valid positive price.',
      });
      return;
    }

    setIsSaving(true);
    const result = await applyBulkVariants(selectedProductIds, parsedVariants, bulkVariantMode);
    setIsSaving(false);
    if (!result.ok) {
      setStatusMessage({
        tone: 'error',
        text: result.error ?? 'Could not apply bulk variants.',
      });
      return;
    }
    setStatusMessage({
      tone: 'success',
      text: `Applied ${parsedVariants.length} variant(s) to ${result.updatedCount} product(s).`,
    });
    showToast(`Updated variants on ${result.updatedCount} products!`);
  };

  const startInlineVariantEdit = (product: Product) => {
    setEditingProductId(product.id);
    const sourceVariants =
      product.variants && product.variants.length > 0
        ? product.variants
        : [{ label: product.packSize, price: product.price, mrp: product.mrp }];
    setInlineVariants(
      sourceVariants.map((v) =>
        createEmptyVariant(v.label, String(v.price), v.mrp ? String(v.mrp) : ''),
      ),
    );
  };

  const saveInlineVariantEdit = async (productId: string) => {
    const parsed = toProductVariants(inlineVariants);
    if (parsed.length === 0) {
      setStatusMessage({
        tone: 'error',
        text: 'Keep at least one variant with a valid pack label and positive price.',
      });
      return;
    }
    setIsSaving(true);
    const res = await updateProductVariants(productId, parsed, 'replace');
    setIsSaving(false);
    if (!res.ok) {
      setStatusMessage({ tone: 'error', text: res.error ?? 'Failed saving variants.' });
      return;
    }
    setEditingProductId(null);
    setStatusMessage({
      tone: 'success',
      text: `Saved ${parsed.length} variant(s) for product.`,
    });
    showToast('Product variants updated!');
  };

  const handleDeleteProduct = async (product: Product) => {
    const res = await deleteProduct(product.id);
    if (res.ok) {
      setSelectedProductIds((prev) => prev.filter((id) => id !== product.id));
      setStatusMessage({
        tone: 'info',
        text: `Removed "${product.name}" from store catalog.`,
      });
    }
  };

  return (
    <div className={`container section ${styles.pageWrap}`}>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Shop Manager' },
        ]}
      />

      <div className={styles.topHeader}>
        <div>
          <h1 className={styles.title}>Shop Manager — Bulk Products &amp; Variants</h1>
          <p className={styles.subtitle}>
            Add multiple spice powders, masalas, batters, or pickles at once, import CSV sheets,
            and manage pack-size variants across your entire store.
          </p>
        </div>

        <div className={styles.statsRow}>
          <span className={styles.statPill}>{products.length} Products</span>
          <span className={styles.statPill}>{totalVariantsCount} Pack Variants</span>
          <span
            className={`${styles.statPill} ${
              dataSource === 'mongodb' ? styles.statPillDb : ''
            }`}
          >
            <Database size={14} aria-hidden="true" />
            {dataSource === 'mongodb' ? 'MongoDB Atlas Live' : 'Local + API Sync'}
          </span>
          {customProductCount > 0 && (
            <button
              type="button"
              className={styles.miniIconBtn}
              onClick={() => {
                resetCustomCatalogue();
                setStatusMessage({
                  tone: 'info',
                  text: 'Cleared browser-local product additions back to seeded baseline.',
                });
              }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              Reset Local Additions
            </button>
          )}
          <Button to="/" variant="secondary" size="sm">
            View Live Storefront
          </Button>
        </div>
      </div>

      {statusMessage && (
        <InlineMessage
          tone={statusMessage.tone}
          title={
            statusMessage.tone === 'error'
              ? 'Please check inputs'
              : statusMessage.tone === 'success'
                ? 'Catalog updated'
                : 'Notice'
          }
        >
          {statusMessage.text}
        </InlineMessage>
      )}

      <div className={styles.tabsBar} role="tablist" aria-label="Shop manager tools">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bulk-sheet'}
          className={`${styles.tabBtn} ${activeTab === 'bulk-sheet' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('bulk-sheet')}
        >
          <Plus size={16} aria-hidden="true" />
          Bulk Add Products ({draftRows.length} Rows)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'csv-import'}
          className={`${styles.tabBtn} ${activeTab === 'csv-import' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('csv-import')}
        >
          <FileSpreadsheet size={16} aria-hidden="true" />
          CSV Bulk Import
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'manage-variants'}
          className={`${styles.tabBtn} ${
            activeTab === 'manage-variants' ? styles.tabBtnActive : ''
          }`}
          onClick={() => setActiveTab('manage-variants')}
        >
          <Layers size={16} aria-hidden="true" />
          Bulk Variants &amp; Catalog ({products.length})
        </button>
      </div>

      {/* =======================================================
          TAB 1: MULTI-ROW BULK PRODUCT & VARIANT BUILDER
         ======================================================= */}
      {activeTab === 'bulk-sheet' && (
        <section className={styles.panelCard} aria-label="Bulk add product rows">
          <div className={styles.panelToolbar}>
            <h2 className={styles.panelTitle}>Multi-Product &amp; Variant Builder</h2>
            <div className={styles.toolbarActions}>
              <button type="button" className={styles.miniIconBtn} onClick={handleLoadSampleRows}>
                Load 2 Sample Products
              </button>
              <button
                type="button"
                className={styles.miniIconBtn}
                onClick={() => setDraftRows((prev) => [...prev, createEmptyDraftRow()])}
              >
                <Plus size={14} aria-hidden="true" /> Add Row
              </button>
              <button
                type="button"
                className={styles.miniIconBtn}
                onClick={() =>
                  setDraftRows((prev) => [
                    ...prev,
                    createEmptyDraftRow('spice-powders'),
                    createEmptyDraftRow('masalas'),
                    createEmptyDraftRow('batters-pastes'),
                    createEmptyDraftRow('pickles'),
                    createEmptyDraftRow('spice-powders'),
                  ])
                }
              >
                <Plus size={14} aria-hidden="true" /> Add 5 Rows
              </button>
            </div>
          </div>

          <div className={styles.draftList}>
            {draftRows.map((row, idx) => (
              <div key={row.rowId} className={styles.draftCard}>
                <div className={styles.draftTop}>
                  <span className={styles.draftBadge}>Product Row #{idx + 1}</span>
                  <div className={styles.toolbarActions}>
                    <button
                      type="button"
                      className={styles.miniIconBtn}
                      onClick={() =>
                        setDraftRows((prev) => [
                          ...prev,
                          {
                            ...row,
                            rowId: createUid('row'),
                            name: row.name ? `${row.name} (Copy)` : '',
                            variants: row.variants.map((v) => ({ ...v, id: createUid('var') })),
                          },
                        ])
                      }
                    >
                      <Copy size={13} aria-hidden="true" /> Duplicate
                    </button>
                    {draftRows.length > 1 && (
                      <button
                        type="button"
                        className={styles.dangerIconBtn}
                        onClick={() =>
                          setDraftRows((prev) => prev.filter((item) => item.rowId !== row.rowId))
                        }
                      >
                        <Trash2 size={13} aria-hidden="true" /> Remove Row
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.draftGrid}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor={`name-${row.rowId}`}>
                      Product Name *
                    </label>
                    <input
                      id={`name-${row.rowId}`}
                      className={styles.input}
                      placeholder="e.g. Garam Masala Powder"
                      value={row.name}
                      onChange={(e) => updateDraftField(row.rowId, 'name', e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor={`cat-${row.rowId}`}>
                      Category *
                    </label>
                    <select
                      id={`cat-${row.rowId}`}
                      className={styles.select}
                      value={row.categorySlug}
                      onChange={(e) =>
                        updateDraftField(row.rowId, 'categorySlug', e.target.value as CategorySlug)
                      }
                    >
                      {categories.map((cat) => (
                        <option key={cat.slug} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor={`img-${row.rowId}`}>
                      Product Image
                    </label>
                    <div className={styles.imagePickerRow}>
                      <img
                        src={row.image || CATEGORY_DEFAULT_IMAGE[row.categorySlug]}
                        alt=""
                        className={styles.previewThumb}
                      />
                      <select
                        id={`img-${row.rowId}`}
                        className={styles.select}
                        value={
                          STORE_IMAGE_PRESETS.some((p) => p.path === row.image)
                            ? row.image
                            : 'custom'
                        }
                        onChange={(e) => {
                          if (e.target.value === 'custom') {
                            updateDraftField(row.rowId, 'image', '');
                          } else {
                            updateDraftField(row.rowId, 'image', e.target.value);
                          }
                        }}
                      >
                        {STORE_IMAGE_PRESETS.map((preset) => (
                          <option key={preset.path} value={preset.path}>
                            {preset.label} Photo
                          </option>
                        ))}
                        <option value="custom">Custom Image URL</option>
                      </select>
                    </div>
                    {!STORE_IMAGE_PRESETS.some((p) => p.path === row.image) && (
                      <input
                        className={styles.input}
                        aria-label={`Row ${idx + 1} custom image URL`}
                        placeholder="https://... or /images/products/..."
                        value={row.image}
                        onChange={(e) => updateDraftField(row.rowId, 'image', e.target.value)}
                      />
                    )}
                  </div>
                </div>

                <div className={styles.draftGridWide}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor={`desc-${row.rowId}`}>
                      Description
                    </label>
                    <input
                      id={`desc-${row.rowId}`}
                      className={styles.input}
                      placeholder="Aroma, taste, and best pairing notes..."
                      value={row.description}
                      onChange={(e) => updateDraftField(row.rowId, 'description', e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor={`ing-${row.rowId}`}>
                      Ingredients (comma-separated)
                    </label>
                    <input
                      id={`ing-${row.rowId}`}
                      className={styles.input}
                      placeholder="e.g. Coriander, Cumin, Red Chillies"
                      value={row.ingredientsText}
                      onChange={(e) =>
                        updateDraftField(row.rowId, 'ingredientsText', e.target.value)
                      }
                    />
                  </div>
                </div>

                <div className={styles.variantsBox}>
                  <div className={styles.variantsHeader}>
                    <span className={styles.fieldLabel}>
                      Pack Variants (Price ₹ &amp; Optional MRP) *
                    </span>
                    <div className={styles.toolbarActions}>
                      <button
                        type="button"
                        className={styles.miniIconBtn}
                        onClick={() =>
                          applyPackPresetToDraftRow(row.rowId, ['250 g', '500 g', '1 kg'])
                        }
                      >
                        Preset: 250g / 500g / 1kg
                      </button>
                      <button
                        type="button"
                        className={styles.miniIconBtn}
                        onClick={() =>
                          applyPackPresetToDraftRow(row.rowId, [
                            '250 g Glass Jar',
                            '500 g Glass Jar',
                          ])
                        }
                      >
                        Preset: Pickle Jars
                      </button>
                      <button
                        type="button"
                        className={styles.miniIconBtn}
                        onClick={() => addVariantToDraftRow(row.rowId)}
                      >
                        <Plus size={13} aria-hidden="true" /> Add Variant
                      </button>
                    </div>
                  </div>

                  <VariantRowsEditor
                    rows={row.variants}
                    contextLabel={`Row ${idx + 1}`}
                    onChange={(variantId, field, value) =>
                      updateDraftVariant(row.rowId, variantId, field, value)
                    }
                    onRemove={(variantId) => removeVariantFromDraftRow(row.rowId, variantId)}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className={styles.publishBar}>
            <span className={styles.mutedMeta}>
              {validatedDrafts.readyInputs.length} valid product row(s) ready to publish
              {validatedDrafts.incompleteRowNumbers.length > 0
                ? ` • Check row(s): ${validatedDrafts.incompleteRowNumbers.join(', ')}`
                : ''}
            </span>
            <Button onClick={handlePublishDraftRows} disabled={isSaving}>
              <Save size={16} aria-hidden="true" />
              {isSaving
                ? 'Publishing...'
                : `Publish ${validatedDrafts.readyInputs.length} Product(s) to Store`}
            </Button>
          </div>
        </section>
      )}

      {/* =======================================================
          TAB 2: CSV BULK IMPORT
         ======================================================= */}
      {activeTab === 'csv-import' && (
        <section className={styles.panelCard} aria-label="CSV bulk import">
          <div className={styles.panelToolbar}>
            <div>
              <h2 className={styles.panelTitle}>CSV Bulk Product &amp; Variant Import</h2>
              <p className={styles.mutedMeta}>
                Use pipe syntax for multiple pack variants:{' '}
                <code>250 g:150:175 | 500 g:285:320 | 1 kg:540</code>
              </p>
            </div>
            <div className={styles.toolbarActions}>
              <button
                type="button"
                className={styles.miniIconBtn}
                onClick={handleDownloadSampleCsv}
              >
                <Download size={14} aria-hidden="true" /> Download Sample CSV
              </button>
              <button
                type="button"
                className={styles.miniIconBtn}
                onClick={() => setCsvText(generateSampleBulkCsv())}
              >
                Fill Example CSV
              </button>
              <label className={styles.fileUploadLabel}>
                <Upload size={14} aria-hidden="true" />
                Upload .csv File
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleCsvFileUpload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="bulk-csv-textarea" className={styles.fieldLabel}>
              Paste CSV Rows (name, categorySlug, packSize, price, mrp, variants, description,
              ingredients, image)
            </label>
            <textarea
              id="bulk-csv-textarea"
              className={styles.textarea}
              placeholder={generateSampleBulkCsv()}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
          </div>

          {csvParsedRows.length > 0 && (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Variants</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {csvParsedRows.map((parsed) => (
                    <tr key={parsed.rowNumber}>
                      <td>#{parsed.rowNumber}</td>
                      <td>{parsed.rawName || '—'}</td>
                      <td>{parsed.input?.categorySlug ?? (parsed.rawCategory || '—')}</td>
                      <td>
                        {parsed.input?.variants ? (
                          <div className={styles.variantChipList}>
                            {parsed.input.variants.map((v) => (
                              <span key={v.label} className={styles.variantChip}>
                                {v.label} • {formatINR(v.price)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {parsed.errors.length === 0 ? (
                          <span className={styles.pillOk}>Ready</span>
                        ) : (
                          <span className={styles.pillErr}>{parsed.errors[0]}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className={styles.publishBar}>
            <span className={styles.mutedMeta}>
              {validCsvInputs.length} valid row(s) detected out of {csvParsedRows.length}
            </span>
            <Button onClick={handleImportValidCsv} disabled={isSaving || validCsvInputs.length === 0}>
              <Upload size={16} aria-hidden="true" />
              Import {validCsvInputs.length} Valid Product(s)
            </Button>
          </div>
        </section>
      )}

      {/* =======================================================
          TAB 3: BULK VARIANTS & CATALOG MANAGEMENT
         ======================================================= */}
      {activeTab === 'manage-variants' && (
        <section className={styles.panelCard} aria-label="Manage variants and catalog">
          <div className={styles.bulkVariantBox}>
            <div className={styles.panelToolbar}>
              <div>
                <h2 className={styles.panelTitle}>Bulk Apply Pack Variants to Existing Products</h2>
                <p className={styles.mutedMeta}>
                  Check multiple products below, define one or more pack variants here, and apply them
                  all at once.
                </p>
              </div>
              <button
                type="button"
                className={styles.miniIconBtn}
                onClick={() =>
                  setBulkVariantRows((prev) => [...prev, createEmptyVariant('2 kg Bulk', '980', '')])
                }
              >
                <Plus size={14} aria-hidden="true" /> Add Variant Tier
              </button>
            </div>

            <VariantRowsEditor
              rows={bulkVariantRows}
              contextLabel="Bulk variant"
              onChange={(variantId, field, value) =>
                setBulkVariantRows((prev) =>
                  prev.map((item) => (item.id === variantId ? { ...item, [field]: value } : item)),
                )
              }
              onRemove={(variantId) =>
                setBulkVariantRows((prev) => prev.filter((item) => item.id !== variantId))
              }
            />

            <div className={styles.publishBar}>
              <div className={styles.toolbarActions}>
                <label className={styles.fieldLabel} htmlFor="bulk-variant-mode">
                  Update Mode:
                </label>
                <select
                  id="bulk-variant-mode"
                  className={styles.select}
                  style={{ width: 'auto' }}
                  value={bulkVariantMode}
                  onChange={(e) => setBulkVariantMode(e.target.value as 'append' | 'replace')}
                >
                  <option value="append">Append / Update matching pack labels</option>
                  <option value="replace">Replace all variants on selected products</option>
                </select>
              </div>

              <Button
                onClick={handleApplyBulkVariants}
                disabled={isSaving || selectedProductIds.length === 0}
              >
                <CheckSquare size={15} aria-hidden="true" />
                Apply Variants to {selectedProductIds.length} Selected
              </Button>
            </div>
          </div>

          <div className={styles.panelToolbar}>
            <div className={styles.toolbarActions} style={{ flex: 1 }}>
              <input
                className={styles.input}
                style={{ maxWidth: '280px' }}
                placeholder="Search products by name or ID..."
                aria-label="Filter catalog products"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
              />
              <select
                className={styles.select}
                style={{ maxWidth: '200px' }}
                aria-label="Filter by category"
                value={catalogCatFilter}
                onChange={(e) => setCatalogCatFilter(e.target.value)}
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <button type="button" className={styles.miniIconBtn} onClick={handleSelectAllFiltered}>
              {filteredCatalog.length > 0 &&
              filteredCatalog.every((p) => selectedProductIds.includes(p.id))
                ? 'Unselect All Filtered'
                : `Select All Filtered (${filteredCatalog.length})`}
            </button>
          </div>

          <div className={styles.draftList}>
            {filteredCatalog.map((product) => {
              const checked = selectedProductIds.includes(product.id);
              const isEditingThis = editingProductId === product.id;

              return (
                <div key={product.id} className={styles.productManageRow}>
                  <div className={styles.productManageMain}>
                    <label className={styles.productManageLeft}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelectProduct(product.id)}
                        aria-label={`Select ${product.name}`}
                      />
                      <img src={product.image} alt="" className={styles.previewThumb} />
                      <div>
                        <strong>{product.name}</strong>{' '}
                        <span className={styles.mutedMeta}>
                          ({product.id} • {product.category})
                        </span>
                        <div className={styles.variantChipList} style={{ marginTop: '4px' }}>
                          {(
                            product.variants ?? [
                              { label: product.packSize, price: product.price, mrp: product.mrp },
                            ]
                          ).map((v) => (
                            <span key={v.label} className={styles.variantChip}>
                              {v.label}: {formatINR(v.price)}
                            </span>
                          ))}
                        </div>
                      </div>
                    </label>

                    <div className={styles.toolbarActions}>
                      <button
                        type="button"
                        className={styles.miniIconBtn}
                        onClick={() =>
                          isEditingThis ? setEditingProductId(null) : startInlineVariantEdit(product)
                        }
                      >
                        {isEditingThis ? 'Close Editor' : 'Edit Variants'}
                      </button>
                      <button
                        type="button"
                        className={styles.dangerIconBtn}
                        onClick={() => handleDeleteProduct(product)}
                        aria-label={`Delete ${product.name}`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isEditingThis && (
                    <div className={styles.inlineEditorBox}>
                      <div className={styles.variantsHeader}>
                        <span className={styles.fieldLabel}>
                          Editing Variants for {product.name}
                        </span>
                        <button
                          type="button"
                          className={styles.miniIconBtn}
                          onClick={() =>
                            setInlineVariants((prev) => [
                              ...prev,
                              createEmptyVariant('1 kg', '', ''),
                            ])
                          }
                        >
                          <Plus size={13} aria-hidden="true" /> Add Variant
                        </button>
                      </div>

                      <VariantRowsEditor
                        rows={inlineVariants}
                        contextLabel={product.name}
                        onChange={(variantId, field, value) =>
                          setInlineVariants((prev) =>
                            prev.map((item) =>
                              item.id === variantId ? { ...item, [field]: value } : item,
                            ),
                          )
                        }
                        onRemove={(variantId) =>
                          setInlineVariants((prev) => prev.filter((item) => item.id !== variantId))
                        }
                      />

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <Button size="sm" onClick={() => saveInlineVariantEdit(product.id)}>
                          <Save size={14} aria-hidden="true" /> Save Variants
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
