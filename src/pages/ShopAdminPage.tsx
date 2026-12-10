import {
  Activity,
  CheckSquare,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  Layers,
  PackageCheck,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { InlineMessage } from '../components/ui/InlineMessage';
import { useAuth } from '../context/AuthContext';
import { useCatalogue } from '../context/CatalogueContext';
import { useToast } from '../context/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import type {
  AuthUser,
  CategorySlug,
  OrderRecord,
  OrderStatus,
  Product,
  ProductVariant,
  UserRole,
} from '../types/store';
import {
  CATEGORY_DEFAULT_IMAGE,
  STORE_IMAGE_PRESETS,
  generateSampleBulkCsv,
  parseBulkCsv,
  type CreateProductInput,
} from '../utils/catalogueBulk';
import { formatINR } from '../utils/formatCurrency';
import styles from './ShopAdminPage.module.css';

type AdminTab = 'bulk-sheet' | 'csv-import' | 'manage-variants' | 'orders-desk' | 'team-roles';

interface EnquiryRecord {
  referenceId: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

interface HealthSummary {
  database?: string;
  databaseName?: string;
  latencyMs?: number;
  error?: string | null;
  collections?: {
    categories?: number;
    products?: number;
    users?: number;
    orders?: number;
    enquiries?: number;
  };
}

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

interface InlineProductEditForm {
  name: string;
  categorySlug: CategorySlug;
  subcategory: string;
  description: string;
  ingredientsText: string;
  storage: string;
  tagsText: string;
  image: string;
  featured: boolean;
  bestSeller: boolean;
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
    updateProduct,
    applyBulkVariants,
    deleteProduct,
    resetCustomCatalogue,
  } = useCatalogue();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>('bulk-sheet');
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Orders & DB health desk state
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [adminEnquiries, setAdminEnquiries] = useState<EnquiryRecord[]>([]);
  const [healthInfo, setHealthInfo] = useState<HealthSummary | null>(null);

  // Admin-only Users & Staff management state
  const [staffUsers, setStaffUsers] = useState<AuthUser[]>([]);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'shop_staff' | 'admin'>('shop_staff');

  const loadOrdersDesk = useCallback(async () => {
    try {
      const [ordersRes, enqRes, healthRes] = await Promise.all([
        fetch('/api/orders/all', { credentials: 'include' }),
        fetch('/api/contact/all', { credentials: 'include' }),
        fetch('/api/health', { credentials: 'include' }),
      ]);
      if (ordersRes.ok) {
        const j = (await ordersRes.json()) as { orders?: OrderRecord[] };
        setAdminOrders(Array.isArray(j.orders) ? j.orders : []);
      }
      if (enqRes.ok) {
        const j = (await enqRes.json()) as { enquiries?: EnquiryRecord[] };
        setAdminEnquiries(Array.isArray(j.enquiries) ? j.enquiries : []);
      }
      if (healthRes.ok) {
        setHealthInfo((await healthRes.json()) as HealthSummary);
      }
    } catch {
      // Ignore offline errors gracefully
    }
  }, []);

  const loadTeamUsers = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch('/api/auth/users', { credentials: 'include' });
      if (res.ok) {
        const j = (await res.json()) as { users?: AuthUser[] };
        setStaffUsers(Array.isArray(j.users) ? j.users : []);
      }
    } catch {
      // Ignore
    }
  }, [isAdmin]);

  useEffect(() => {
    if (activeTab === 'orders-desk') {
      void loadOrdersDesk();
    } else if (activeTab === 'team-roles' && isAdmin) {
      void loadTeamUsers();
    }
  }, [activeTab, isAdmin, loadOrdersDesk, loadTeamUsers]);

  const handleOrderStatusChange = async (referenceId: string, nextStatus: OrderStatus) => {
    const res = await fetch(`/api/orders/${encodeURIComponent(referenceId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      setStatusMessage({ tone: 'error', text: err.error ?? 'Failed updating order status.' });
      return;
    }
    setAdminOrders((prev) =>
      prev.map((o) => (o.referenceId === referenceId ? { ...o, status: nextStatus } : o)),
    );
    showToast(`Order ${referenceId} marked ${nextStatus}`);
  };

  const handleCreateStaff = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = await fetch('/api/auth/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        fullName: newStaffName,
        email: newStaffEmail,
        password: newStaffPassword,
        role: newStaffRole,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { user?: AuthUser; error?: string };
    if (!res.ok || !json.user) {
      setStatusMessage({ tone: 'error', text: json.error ?? 'Failed creating staff account.' });
      return;
    }
    setStaffUsers((prev) => [json.user!, ...prev]);
    setNewStaffName('');
    setNewStaffEmail('');
    setNewStaffPassword('');
    showToast(`Created ${json.user.role} account for ${json.user.fullName}`);
  };

  const handleUpdateUserRole = async (
    targetUserId: string,
    updates: { role?: UserRole; isActive?: boolean },
  ) => {
    const res = await fetch(`/api/auth/users/${encodeURIComponent(targetUserId)}/role`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(updates),
    });
    const json = (await res.json().catch(() => ({}))) as { user?: AuthUser; error?: string };
    if (!res.ok || !json.user) {
      setStatusMessage({ tone: 'error', text: json.error ?? 'Could not update user role.' });
      return;
    }
    setStaffUsers((prev) => prev.map((u) => (u.userId === targetUserId ? json.user! : u)));
    showToast('Updated account role / status');
  };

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
  const [inlineEditForm, setInlineEditForm] = useState<InlineProductEditForm | null>(null);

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

  const startInlineProductEdit = (product: Product) => {
    setEditingProductId(product.id);
    const sourceVariants =
      product.variants && product.variants.length > 0
        ? product.variants
        : [{ label: product.packSize, price: product.price, mrp: product.mrp }];
    setInlineEditForm({
      name: product.name,
      categorySlug: product.categorySlug,
      subcategory: product.subcategory ?? '',
      description: product.description,
      ingredientsText: product.ingredients.join(', '),
      storage: product.storage ?? '',
      tagsText: (product.tags ?? []).join(', '),
      image: product.image,
      featured: Boolean(product.featured),
      bestSeller: Boolean(product.bestSeller),
      variants: sourceVariants.map((v) =>
        createEmptyVariant(v.label, String(v.price), v.mrp ? String(v.mrp) : ''),
      ),
    });
  };

  const saveInlineProductEdit = async (productId: string) => {
    if (!inlineEditForm) return;

    const trimmedName = inlineEditForm.name.trim();
    if (!trimmedName) {
      setStatusMessage({ tone: 'error', text: 'Product name cannot be empty.' });
      return;
    }

    const trimmedDesc = inlineEditForm.description.trim();
    if (!trimmedDesc) {
      setStatusMessage({ tone: 'error', text: 'Product description cannot be empty.' });
      return;
    }

    const parsed = toProductVariants(inlineEditForm.variants);
    if (parsed.length === 0 || parsed.length !== inlineEditForm.variants.length) {
      setStatusMessage({
        tone: 'error',
        text: 'Each pack variant must have a pack size label and a positive selling price.',
      });
      return;
    }

    const ingredients = inlineEditForm.ingredientsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (ingredients.length === 0) {
      setStatusMessage({ tone: 'error', text: 'Provide at least one ingredient.' });
      return;
    }

    const tags = inlineEditForm.tagsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    setIsSaving(true);
    const res = await updateProduct(productId, {
      name: trimmedName,
      categorySlug: inlineEditForm.categorySlug,
      subcategory: inlineEditForm.subcategory.trim() || undefined,
      description: trimmedDesc,
      ingredients,
      storage:
        inlineEditForm.storage.trim() ||
        'Store in a cool, airtight container away from moisture.',
      tags,
      image: inlineEditForm.image.trim() || CATEGORY_DEFAULT_IMAGE[inlineEditForm.categorySlug],
      featured: inlineEditForm.featured,
      bestSeller: inlineEditForm.bestSeller,
      variants: parsed,
    });
    setIsSaving(false);

    if (!res.ok) {
      setStatusMessage({ tone: 'error', text: res.error ?? 'Failed saving product details.' });
      return;
    }
    setEditingProductId(null);
    setInlineEditForm(null);
    setStatusMessage({
      tone: 'success',
      text: `Saved changes to "${trimmedName}" (${parsed.length} pack variant${parsed.length === 1 ? '' : 's'}).`,
    });
    showToast(`Updated ${trimmedName}!`);
  };

  const handleDeleteProduct = async (product: Product) => {
    const res = await deleteProduct(product.id);
    if (!res.ok) {
      setStatusMessage({
        tone: 'error',
        text: res.error ?? 'Only Store Owner (admin) can delete products.',
      });
      return;
    }
    setSelectedProductIds((prev) => prev.filter((id) => id !== product.id));
    setStatusMessage({
      tone: 'info',
      text: `Removed "${product.name}" from store catalog.`,
    });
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
          <h1 className={styles.title}>Superadmin Store Console — Products, Prices &amp; Orders</h1>
          <p className={styles.subtitle}>
            {user ? `Signed in as ${user.fullName} (${user.role.replace('_', ' ')}). ` : ''}
            Add new products, edit product names, prices, details, and pack sizes, or manage
            customer orders live.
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
          Edit Products &amp; Prices ({products.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'orders-desk'}
          className={`${styles.tabBtn} ${activeTab === 'orders-desk' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('orders-desk')}
        >
          <PackageCheck size={16} aria-hidden="true" />
          Customer Orders &amp; DB
        </button>
        {isAdmin && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'team-roles'}
            className={`${styles.tabBtn} ${activeTab === 'team-roles' ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab('team-roles')}
          >
            <Users size={16} aria-hidden="true" />
            Team &amp; Roles
          </button>
        )}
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
                        onClick={() => {
                          if (isEditingThis) {
                            setEditingProductId(null);
                            setInlineEditForm(null);
                          } else {
                            startInlineProductEdit(product);
                          }
                        }}
                      >
                        {isEditingThis ? 'Close Editor' : 'Edit Product'}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          className={styles.dangerIconBtn}
                          onClick={() => handleDeleteProduct(product)}
                          aria-label={`Delete ${product.name}`}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditingThis && inlineEditForm && (
                    <div className={styles.inlineEditorBox}>
                      <div className={styles.draftGrid}>
                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`edit-name-${product.id}`}>
                            Product Name *
                          </label>
                          <input
                            id={`edit-name-${product.id}`}
                            className={styles.input}
                            value={inlineEditForm.name}
                            onChange={(e) =>
                              setInlineEditForm((prev) =>
                                prev ? { ...prev, name: e.target.value } : prev,
                              )
                            }
                          />
                        </div>

                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`edit-cat-${product.id}`}>
                            Category *
                          </label>
                          <select
                            id={`edit-cat-${product.id}`}
                            className={styles.select}
                            value={inlineEditForm.categorySlug}
                            onChange={(e) =>
                              setInlineEditForm((prev) =>
                                prev
                                  ? { ...prev, categorySlug: e.target.value as CategorySlug }
                                  : prev,
                              )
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
                          <label className={styles.fieldLabel} htmlFor={`edit-sub-${product.id}`}>
                            Subcategory
                          </label>
                          <input
                            id={`edit-sub-${product.id}`}
                            className={styles.input}
                            placeholder="e.g. Pure Powders"
                            value={inlineEditForm.subcategory}
                            onChange={(e) =>
                              setInlineEditForm((prev) =>
                                prev ? { ...prev, subcategory: e.target.value } : prev,
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className={styles.draftGridWide}>
                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`edit-desc-${product.id}`}>
                            Product Description *
                          </label>
                          <textarea
                            id={`edit-desc-${product.id}`}
                            className={styles.textarea}
                            rows={2}
                            value={inlineEditForm.description}
                            onChange={(e) =>
                              setInlineEditForm((prev) =>
                                prev ? { ...prev, description: e.target.value } : prev,
                              )
                            }
                          />
                        </div>

                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`edit-img-${product.id}`}>
                            Product Image
                          </label>
                          <div className={styles.imagePickerRow}>
                            <img
                              src={
                                inlineEditForm.image ||
                                CATEGORY_DEFAULT_IMAGE[inlineEditForm.categorySlug]
                              }
                              alt=""
                              className={styles.previewThumb}
                            />
                            <select
                              id={`edit-img-${product.id}`}
                              className={styles.select}
                              value={
                                STORE_IMAGE_PRESETS.some((p) => p.path === inlineEditForm.image)
                                  ? inlineEditForm.image
                                  : 'custom'
                              }
                              onChange={(e) =>
                                setInlineEditForm((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        image: e.target.value === 'custom' ? '' : e.target.value,
                                      }
                                    : prev,
                                )
                              }
                            >
                              {STORE_IMAGE_PRESETS.map((preset) => (
                                <option key={preset.path} value={preset.path}>
                                  {preset.label} Photo
                                </option>
                              ))}
                              <option value="custom">Custom Image URL</option>
                            </select>
                          </div>
                          {!STORE_IMAGE_PRESETS.some((p) => p.path === inlineEditForm.image) && (
                            <input
                              className={styles.input}
                              aria-label={`Custom image URL for ${product.name}`}
                              placeholder="https://... or /images/products/..."
                              value={inlineEditForm.image}
                              onChange={(e) =>
                                setInlineEditForm((prev) =>
                                  prev ? { ...prev, image: e.target.value } : prev,
                                )
                              }
                            />
                          )}
                        </div>
                      </div>

                      <div className={styles.draftGrid}>
                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`edit-ing-${product.id}`}>
                            Ingredients (comma-separated)
                          </label>
                          <input
                            id={`edit-ing-${product.id}`}
                            className={styles.input}
                            value={inlineEditForm.ingredientsText}
                            onChange={(e) =>
                              setInlineEditForm((prev) =>
                                prev ? { ...prev, ingredientsText: e.target.value } : prev,
                              )
                            }
                          />
                        </div>

                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`edit-stor-${product.id}`}>
                            Storage Notes
                          </label>
                          <input
                            id={`edit-stor-${product.id}`}
                            className={styles.input}
                            value={inlineEditForm.storage}
                            onChange={(e) =>
                              setInlineEditForm((prev) =>
                                prev ? { ...prev, storage: e.target.value } : prev,
                              )
                            }
                          />
                        </div>

                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`edit-tags-${product.id}`}>
                            Search Tags (comma-separated)
                          </label>
                          <input
                            id={`edit-tags-${product.id}`}
                            className={styles.input}
                            value={inlineEditForm.tagsText}
                            onChange={(e) =>
                              setInlineEditForm((prev) =>
                                prev ? { ...prev, tagsText: e.target.value } : prev,
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className={styles.variantsHeader}>
                        <span className={styles.fieldLabel}>
                          Pack Sizes, Prices (₹) &amp; MRP (₹) for {inlineEditForm.name || product.name}
                        </span>
                        <div className={styles.toolbarActions}>
                          <label className={styles.checkboxLabel}>
                            <input
                              type="checkbox"
                              checked={inlineEditForm.featured}
                              onChange={(e) =>
                                setInlineEditForm((prev) =>
                                  prev ? { ...prev, featured: e.target.checked } : prev,
                                )
                              }
                            />
                            Featured
                          </label>
                          <label className={styles.checkboxLabel}>
                            <input
                              type="checkbox"
                              checked={inlineEditForm.bestSeller}
                              onChange={(e) =>
                                setInlineEditForm((prev) =>
                                  prev ? { ...prev, bestSeller: e.target.checked } : prev,
                                )
                              }
                            />
                            Best Seller
                          </label>
                          <button
                            type="button"
                            className={styles.miniIconBtn}
                            onClick={() =>
                              setInlineEditForm((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      variants: [
                                        ...prev.variants,
                                        createEmptyVariant('1 kg', '', ''),
                                      ],
                                    }
                                  : prev,
                              )
                            }
                          >
                            <Plus size={13} aria-hidden="true" /> Add Pack Size
                          </button>
                        </div>
                      </div>

                      <VariantRowsEditor
                        rows={inlineEditForm.variants}
                        contextLabel={product.name}
                        onChange={(variantId, field, value) =>
                          setInlineEditForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  variants: prev.variants.map((item) =>
                                    item.id === variantId ? { ...item, [field]: value } : item,
                                  ),
                                }
                              : prev,
                          )
                        }
                        onRemove={(variantId) =>
                          setInlineEditForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  variants: prev.variants.filter((item) => item.id !== variantId),
                                }
                              : prev,
                          )
                        }
                      />

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <Button size="sm" onClick={() => saveInlineProductEdit(product.id)}>
                          <Save size={14} aria-hidden="true" /> Save Product Changes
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

      {/* =======================================================
          TAB 4: ORDERS, ENQUIRIES & LIVE MONGODB HEALTH
         ======================================================= */}
      {activeTab === 'orders-desk' && (
        <section className={styles.panelCard} aria-label="Orders and database health">
          <div className={styles.panelToolbar}>
            <div>
              <h2 className={styles.panelTitle}>Store Orders &amp; Database Diagnostics</h2>
              <p className={styles.mutedMeta}>
                Monitor MongoDB Atlas latency and update Cash on Delivery or Enquiry fulfillment statuses.
              </p>
            </div>
            <button type="button" className={styles.miniIconBtn} onClick={() => void loadOrdersDesk()}>
              <Activity size={14} aria-hidden="true" /> Refresh Status
            </button>
          </div>

          {healthInfo && (
            <div className={styles.bulkVariantBox}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)', fontSize: 'var(--text-sm)' }}>
                <span>
                  Database: <strong>{healthInfo.database ?? 'unknown'}</strong>{' '}
                  {healthInfo.databaseName ? `(${healthInfo.databaseName})` : ''}
                </span>
                {typeof healthInfo.latencyMs === 'number' && (
                  <span>
                    Ping Latency: <strong>{healthInfo.latencyMs} ms</strong>
                  </span>
                )}
                {healthInfo.collections && (
                  <span>
                    Collections: {healthInfo.collections.products ?? 0} products •{' '}
                    {healthInfo.collections.orders ?? 0} orders •{' '}
                    {healthInfo.collections.users ?? 0} users •{' '}
                    {healthInfo.collections.enquiries ?? 0} enquiries
                  </span>
                )}
              </div>
            </div>
          )}

          {adminOrders.length === 0 ? (
            <p className={styles.mutedMeta}>No orders recorded in database yet.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {adminOrders.map((order) => (
                    <tr key={order.referenceId}>
                      <td>
                        <strong className="tabular-nums">{order.referenceId}</strong>
                        <div className={styles.mutedMeta}>
                          {order.paymentMethod === 'enquiry' ? 'Enquiry' : 'COD'}
                        </div>
                      </td>
                      <td>
                        <div>{order.customer.fullName}</div>
                        <div className={styles.mutedMeta}>
                          {order.customer.city}, {order.customer.postalCode}
                        </div>
                      </td>
                      <td>
                        {order.items.map((i) => `${i.name} (${i.variantLabel}) ×${i.quantity}`).join(', ')}
                      </td>
                      <td className="tabular-nums">
                        <strong>{formatINR(order.totalEstimate)}</strong>
                      </td>
                      <td>
                        <select
                          aria-label={`Status for ${order.referenceId}`}
                          className={styles.select}
                          value={order.status ?? 'received'}
                          onChange={(e) =>
                            handleOrderStatusChange(
                              order.referenceId,
                              e.target.value as OrderStatus,
                            )
                          }
                        >
                          <option value="received">Received</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="packed">Packed</option>
                          <option value="dispatched">Dispatched</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {adminEnquiries.length > 0 && (
            <div>
              <h3 style={{ fontSize: 'var(--text-base)', marginBottom: 'var(--space-2)' }}>
                Recent Customer Enquiries ({adminEnquiries.length})
              </h3>
              <div className={styles.draftList}>
                {adminEnquiries.slice(0, 8).map((enq) => (
                  <div key={enq.referenceId} className={styles.productManageRow}>
                    <div>
                      <strong>{enq.subject}</strong> — {enq.name} ({enq.email})
                      <p className={styles.mutedMeta}>{enq.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* =======================================================
          TAB 5: OWNER-ONLY TEAM & ROLE ACCESS MANAGEMENT
         ======================================================= */}
      {activeTab === 'team-roles' && isAdmin && (
        <section className={styles.panelCard} aria-label="Team and role access management">
          <div>
            <h2 className={styles.panelTitle}>Add Shop Staff or Co-Owner Account</h2>
            <p className={styles.mutedMeta}>
              Create verified logins for kitchen staff (`shop_staff`) or additional store owners (`admin`).
            </p>
          </div>

          <form onSubmit={handleCreateStaff} className={styles.draftCard}>
            <div className={styles.draftGrid}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="staff-name">
                  Full Name *
                </label>
                <input
                  id="staff-name"
                  className={styles.input}
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="e.g. Ramesh Kumar"
                />
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="staff-email">
                  Email *
                </label>
                <input
                  id="staff-email"
                  type="email"
                  className={styles.input}
                  required
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  placeholder="staff@sssmasala.in"
                />
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="staff-password">
                  Temporary Password (8+ chars) *
                </label>
                <input
                  id="staff-password"
                  type="password"
                  className={styles.input}
                  required
                  minLength={8}
                  value={newStaffPassword}
                  onChange={(e) => setNewStaffPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                />
              </div>
            </div>

            <div className={styles.publishBar}>
              <div className={styles.toolbarActions}>
                <label className={styles.fieldLabel} htmlFor="staff-role">
                  Assign Role:
                </label>
                <select
                  id="staff-role"
                  className={styles.select}
                  style={{ width: 'auto' }}
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as 'shop_staff' | 'admin')}
                >
                  <option value="shop_staff">Shop Staff (`shop_staff`)</option>
                  <option value="admin">Store Owner (`admin`)</option>
                </select>
              </div>
              <Button type="submit" size="sm">
                <UserPlus size={15} aria-hidden="true" /> Create Team Account
              </Button>
            </div>
          </form>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {staffUsers.map((account) => {
                  const isSelf = account.userId === user?.userId;
                  return (
                    <tr key={account.userId}>
                      <td>
                        <strong>{account.fullName}</strong>
                        {isSelf && <span className={styles.pillOk}> You</span>}
                      </td>
                      <td>{account.email}</td>
                      <td>
                        <select
                          aria-label={`Role for ${account.email}`}
                          className={styles.select}
                          disabled={isSelf}
                          value={account.role}
                          onChange={(e) =>
                            handleUpdateUserRole(account.userId, {
                              role: e.target.value as UserRole,
                            })
                          }
                        >
                          <option value="customer">customer</option>
                          <option value="shop_staff">shop_staff</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          disabled={isSelf}
                          className={account.isActive ? styles.pillOk : styles.pillErr}
                          onClick={() =>
                            handleUpdateUserRole(account.userId, {
                              isActive: !account.isActive,
                            })
                          }
                        >
                          {account.isActive ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
