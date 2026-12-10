import {
  Activity,
  CheckSquare,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  IndianRupee,
  Layers,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  PackageCheck,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { InlineMessage } from '../components/ui/InlineMessage';
import { useAuth } from '../context/AuthContext';
import { useCatalogue } from '../context/CatalogueContext';
import { useSiteSettings, type SiteSettings } from '../context/SiteSettingsContext';
import { useToast } from '../context/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import type {
  AuthUser,
  CategoryInfo,
  CategorySlug,
  OrderRecord,
  OrderStatus,
  Product,
  ProductVariant,
  StockStatus,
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

type AdminTab =
  | 'overview'
  | 'manage-variants'
  | 'bulk-sheet'
  | 'csv-import'
  | 'orders-desk'
  | 'website-settings'
  | 'team-roles';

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
  stockStatus: StockStatus;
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
      <div className={styles.variantColHeaders} aria-hidden="true">
        <span>Pack Size</span>
        <span>Selling Price (₹)</span>
        <span>MRP (₹)</span>
        <span />
      </div>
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
    title: 'Superadmin Store Console — Products, Prices & Orders',
    description:
      'Manage products, prices, categories, customer orders, enquiries, website content, and team roles for SSS Masala & Pickles.',
  });

  const navigate = useNavigate();
  const {
    categories,
    products,
    dataSource,
    customProductCount,
    addBulkProducts,
    updateProduct,
    updateCategory,
    applyBulkVariants,
    deleteProduct,
    resetCustomCatalogue,
  } = useCatalogue();
  const { user, isAdmin, logout } = useAuth();
  const { settings, updateSiteSettings, resetSiteSettings } = useSiteSettings();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Orders & DB health desk state
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [adminEnquiries, setAdminEnquiries] = useState<EnquiryRecord[]>([]);
  const [healthInfo, setHealthInfo] = useState<HealthSummary | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');

  // Website & Categories Settings drafts
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(settings);
  const [editingCatSlug, setEditingCatSlug] = useState<CategorySlug | null>(null);
  const [catDraft, setCatDraft] = useState<Partial<CategoryInfo>>({});

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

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
    if (activeTab === 'overview' || activeTab === 'orders-desk') {
      void loadOrdersDesk();
    }
    if (activeTab === 'team-roles' && isAdmin) {
      void loadTeamUsers();
    }
  }, [activeTab, isAdmin, loadOrdersDesk, loadTeamUsers]);

  const handleSignOut = async () => {
    await logout();
    navigate('/login?redirect=%2Fadmin', { replace: true });
  };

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

  const handleEnquiryStatusChange = async (referenceId: string, nextStatus: string) => {
    const res = await fetch(`/api/contact/${encodeURIComponent(referenceId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      setStatusMessage({ tone: 'error', text: err.error ?? 'Failed updating enquiry status.' });
      return;
    }
    setAdminEnquiries((prev) =>
      prev.map((enq) => (enq.referenceId === referenceId ? { ...enq, status: nextStatus } : enq)),
    );
    showToast(`Enquiry ${referenceId} marked ${nextStatus}`);
  };

  const handleSaveWebsiteSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSaving(true);
    const res = await updateSiteSettings(settingsDraft);
    setIsSaving(false);
    if (!res.ok) {
      setStatusMessage({
        tone: 'error',
        text: res.error ?? 'Could not save website settings.',
      });
      return;
    }
    setStatusMessage({
      tone: 'success',
      text: res.persistedToDb
        ? 'Published website settings live and saved to MongoDB Atlas.'
        : 'Published website settings live to storefront.',
    });
    showToast('Website settings updated!');
  };

  const handleSaveCategory = async (slug: CategorySlug) => {
    setIsSaving(true);
    const res = await updateCategory(slug, catDraft);
    setIsSaving(false);
    if (!res.ok) {
      setStatusMessage({ tone: 'error', text: res.error ?? 'Failed updating category.' });
      return;
    }
    setEditingCatSlug(null);
    setStatusMessage({
      tone: 'success',
      text: `Updated category "${res.category?.name ?? slug}".`,
    });
    showToast('Category updated!');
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

  // Bulk Product Spreadsheet State
  const [draftRows, setDraftRows] = useState<DraftProductRow[]>(() => [
    createEmptyDraftRow('masalas'),
    createEmptyDraftRow('pickles'),
  ]);

  // CSV Bulk Import State
  const [csvText, setCsvText] = useState('');

  // Existing Catalog & Bulk Variants State
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCatFilter, setCatalogCatFilter] = useState<string>('all');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [showBulkVariantTool, setShowBulkVariantTool] = useState(false);
  const [bulkVariantRows, setBulkVariantRows] = useState<DraftVariantRow[]>(() => [
    createEmptyVariant('1 kg Bulk Pack', '540', '610'),
  ]);
  const [bulkVariantMode, setBulkVariantMode] = useState<'append' | 'replace'>('append');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [inlineEditForm, setInlineEditForm] = useState<InlineProductEditForm | null>(null);

  const editingProduct = useMemo(
    () => (editingProductId ? products.find((p) => p.id === editingProductId) ?? null : null),
    [editingProductId, products],
  );

  useEffect(() => {
    if (!editingProductId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setEditingProductId(null);
        setInlineEditForm(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingProductId]);

  const totalVariantsCount = useMemo(
    () => products.reduce((sum, p) => sum + (p.variants?.length ?? 1), 0),
    [products],
  );

  const orderMetrics = useMemo(() => {
    const totalRevenue = adminOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + (Number(o.totalEstimate) || 0), 0);
    const activeOrders = adminOrders.filter((o) =>
      ['received', 'confirmed', 'packed'].includes(o.status ?? 'received'),
    ).length;
    return { totalRevenue, activeOrders };
  }, [adminOrders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return adminOrders.filter((order) => {
      const currentStatus = order.status ?? 'received';
      if (orderStatusFilter !== 'all' && currentStatus !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        order.referenceId.toLowerCase().includes(q) ||
        order.customer.fullName.toLowerCase().includes(q) ||
        order.customer.city.toLowerCase().includes(q) ||
        (order.customer.phone ?? '').toLowerCase().includes(q)
      );
    });
  }, [adminOrders, orderStatusFilter, orderSearch]);

  // Parsed draft validation
  const validatedDrafts = useMemo(() => {
    const readyInputs: CreateProductInput[] = [];
    const incompleteRowNumbers: number[] = [];

    draftRows.forEach((row, idx) => {
      const variants = toProductVariants(row.variants);
      const hasName = row.name.trim().length > 0;
      if (!hasName && variants.length === 0 && !row.description.trim()) {
        return;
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

  const csvParsedRows = useMemo(
    () => parseBulkCsv(csvText, categories),
    [csvText, categories],
  );
  const validCsvInputs = useMemo(
    () => csvParsedRows.flatMap((r) => (r.input ? [r.input] : [])),
    [csvParsedRows],
  );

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

  /* ---------------- Manual Add Handlers ---------------- */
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

  /* ---------------- CSV Import Handlers ---------------- */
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

  /* ---------------- Catalog & Edit Handlers ---------------- */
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
        text: 'Add at least one variant with pack label and positive price.',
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
      stockStatus: product.stockStatus,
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
      stockStatus: inlineEditForm.stockStatus,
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
    <div className={`container ${styles.consoleWrap}`}>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Superadmin Console' },
        ]}
      />

      <div className={styles.adminShell}>
        {/* =====================================================
            LEFT EXECUTIVE SIDEBAR RAIL
           ===================================================== */}
        <aside className={styles.sidebar} aria-label="Superadmin navigation">
          <div className={styles.sidebarBrand}>
            <span className={styles.sidebarAvatar} aria-hidden="true">
              <ShieldCheck size={20} />
            </span>
            <div className={styles.sidebarIdentity}>
              <span className={styles.sidebarName}>{user?.fullName ?? 'Superadmin'}</span>
              <span className={styles.sidebarRole}>
                {user?.role === 'admin' ? 'Superadmin • Full Control' : 'Store Staff'}
              </span>
            </div>
          </div>

          <div className={styles.navList} role="tablist" aria-label="Superadmin sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              className={`${styles.navTabBtn} ${activeTab === 'overview' ? styles.navTabBtnActive : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              <span className={styles.navTabLeft}>
                <LayoutDashboard size={16} aria-hidden="true" />
                Overview
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'manage-variants'}
              className={`${styles.navTabBtn} ${
                activeTab === 'manage-variants' ? styles.navTabBtnActive : ''
              }`}
              onClick={() => setActiveTab('manage-variants')}
            >
              <span className={styles.navTabLeft}>
                <Layers size={16} aria-hidden="true" />
                Edit Products &amp; Prices
              </span>
              <span className={styles.navCountBadge}>{products.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bulk-sheet'}
              className={`${styles.navTabBtn} ${
                activeTab === 'bulk-sheet' ? styles.navTabBtnActive : ''
              }`}
              onClick={() => setActiveTab('bulk-sheet')}
            >
              <span className={styles.navTabLeft}>
                <Plus size={16} aria-hidden="true" />
                Bulk Add Products
              </span>
              <span className={styles.navCountBadge}>{draftRows.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'csv-import'}
              className={`${styles.navTabBtn} ${
                activeTab === 'csv-import' ? styles.navTabBtnActive : ''
              }`}
              onClick={() => setActiveTab('csv-import')}
            >
              <span className={styles.navTabLeft}>
                <FileSpreadsheet size={16} aria-hidden="true" />
                CSV Bulk Import
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'orders-desk'}
              className={`${styles.navTabBtn} ${
                activeTab === 'orders-desk' ? styles.navTabBtnActive : ''
              }`}
              onClick={() => setActiveTab('orders-desk')}
            >
              <span className={styles.navTabLeft}>
                <PackageCheck size={16} aria-hidden="true" />
                Customer Orders &amp; DB
              </span>
              {adminOrders.length > 0 && (
                <span className={styles.navCountBadge}>{adminOrders.length}</span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'website-settings'}
              className={`${styles.navTabBtn} ${
                activeTab === 'website-settings' ? styles.navTabBtnActive : ''
              }`}
              onClick={() => setActiveTab('website-settings')}
            >
              <span className={styles.navTabLeft}>
                <Globe size={16} aria-hidden="true" />
                Website &amp; Categories
              </span>
            </button>

            {isAdmin && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'team-roles'}
                className={`${styles.navTabBtn} ${
                  activeTab === 'team-roles' ? styles.navTabBtnActive : ''
                }`}
                onClick={() => setActiveTab('team-roles')}
              >
                <span className={styles.navTabLeft}>
                  <Users size={16} aria-hidden="true" />
                  Team &amp; Roles
                </span>
              </button>
            )}
          </div>

          <div className={styles.sidebarFooter}>
            <Link to="/" className={styles.sidebarFooterLink}>
              <ExternalLink size={15} aria-hidden="true" />
              View Live Storefront
            </Link>
            <button type="button" className={styles.sidebarSignOutBtn} onClick={handleSignOut}>
              <LogOut size={15} aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* =====================================================
            MAIN WORKSPACE COLUMN
           ===================================================== */}
        <div className={styles.workspaceMain}>
          <header className={styles.topBarCard}>
            <div>
              <h1 className={styles.topBarTitle}>
                Superadmin Store Console — Products, Prices &amp; Orders
              </h1>
              <p className={styles.topBarSubtitle}>
                Manage every part of {settings.brandName}: products, pack prices, customer orders,
                enquiries, categories, banners, shipping rules, and team access.
              </p>
            </div>

            <div className={styles.topBarActions}>
              <span
                className={`${styles.syncBadge} ${
                  dataSource === 'mongodb' ? styles.syncBadgeDb : ''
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
                      text: 'Cleared browser-local product & category edits back to baseline.',
                    });
                  }}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Reset Local Edits
                </button>
              )}

              <Button
                size="sm"
                onClick={() => setActiveTab('bulk-sheet')}
              >
                <Plus size={15} aria-hidden="true" /> Add Product
              </Button>
              <Button to="/" variant="secondary" size="sm">
                View Live Storefront
              </Button>
            </div>
          </header>

          {statusMessage && (
            <InlineMessage
              tone={statusMessage.tone}
              title={
                statusMessage.tone === 'error'
                  ? 'Please check inputs'
                  : statusMessage.tone === 'success'
                    ? 'Changes published'
                    : 'Notice'
              }
            >
              {statusMessage.text}
            </InlineMessage>
          )}

          {/* =====================================================
              TAB 0: EXECUTIVE OVERVIEW
             ===================================================== */}
          {activeTab === 'overview' && (
            <>
              <section className={styles.kpiGrid} aria-label="Store performance metrics">
                <article className={styles.kpiCard}>
                  <div className={styles.kpiTop}>
                    <span className={styles.kpiLabel}>Live Catalog</span>
                    <span className={styles.kpiIconBox} aria-hidden="true">
                      <Package size={17} />
                    </span>
                  </div>
                  <div className={styles.kpiValue}>{products.length} Products</div>
                  <p className={styles.kpiFoot}>
                    {totalVariantsCount} pack variants across {categories.length} categories
                  </p>
                </article>

                <article className={styles.kpiCard}>
                  <div className={styles.kpiTop}>
                    <span className={styles.kpiLabel}>Order Value</span>
                    <span className={styles.kpiIconBox} aria-hidden="true">
                      <IndianRupee size={17} />
                    </span>
                  </div>
                  <div className={`${styles.kpiValue} tabular-nums`}>
                    {formatINR(orderMetrics.totalRevenue)}
                  </div>
                  <p className={styles.kpiFoot}>{adminOrders.length} total recorded order(s)</p>
                </article>

                <article className={styles.kpiCard}>
                  <div className={styles.kpiTop}>
                    <span className={styles.kpiLabel}>Active Orders</span>
                    <span className={styles.kpiIconBox} aria-hidden="true">
                      <PackageCheck size={17} />
                    </span>
                  </div>
                  <div className={styles.kpiValue}>{orderMetrics.activeOrders} Pending</div>
                  <p className={styles.kpiFoot}>Awaiting confirmation, packing, or dispatch</p>
                </article>

                <article className={styles.kpiCard}>
                  <div className={styles.kpiTop}>
                    <span className={styles.kpiLabel}>Enquiries</span>
                    <span className={styles.kpiIconBox} aria-hidden="true">
                      <MessageSquare size={17} />
                    </span>
                  </div>
                  <div className={styles.kpiValue}>{adminEnquiries.length} Messages</div>
                  <p className={styles.kpiFoot}>
                    Free shipping threshold: {formatINR(settings.freeShippingThreshold)}
                  </p>
                </article>
              </section>

              <div className={styles.overviewGrid}>
                <section className={styles.panelCard} aria-label="Recent customer orders">
                  <div className={styles.panelToolbar}>
                    <div>
                      <h2 className={styles.panelTitle}>Recent Customer Orders</h2>
                      <p className={styles.mutedMeta}>
                        Update order fulfillment live or inspect full customer details.
                      </p>
                    </div>
                    <button
                      type="button"
                      className={styles.miniIconBtn}
                      onClick={() => setActiveTab('orders-desk')}
                    >
                      Open Orders Desk
                    </button>
                  </div>

                  {adminOrders.length === 0 ? (
                    <p className={styles.mutedMeta}>
                      No customer orders yet. Orders placed via Checkout appear here automatically.
                    </p>
                  ) : (
                    <div className={styles.tableWrap}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            <th>Order</th>
                            <th>Customer</th>
                            <th>Total</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {adminOrders.slice(0, 5).map((order) => (
                            <tr key={order.referenceId}>
                              <td>
                                <strong className="tabular-nums">{order.referenceId}</strong>
                                <div className={styles.mutedMeta}>
                                  {order.items.length} item(s) •{' '}
                                  {order.paymentMethod === 'enquiry' ? 'Enquiry' : 'COD'}
                                </div>
                              </td>
                              <td>
                                <div>{order.customer.fullName}</div>
                                <div className={styles.mutedMeta}>{order.customer.city}</div>
                              </td>
                              <td className="tabular-nums">
                                <strong>{formatINR(order.totalEstimate)}</strong>
                              </td>
                              <td>
                                <select
                                  aria-label={`Quick status for ${order.referenceId}`}
                                  className={`${styles.select} ${styles.tableSelect}`}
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
                </section>

                <section className={styles.panelCard} aria-label="Quick superadmin controls">
                  <div>
                    <h2 className={styles.panelTitle}>Quick Store Controls</h2>
                    <p className={styles.mutedMeta}>
                      Jump straight to any section of your website management suite.
                    </p>
                  </div>

                  <div className={styles.quickActionGrid}>
                    <button
                      type="button"
                      className={styles.quickActionCard}
                      onClick={() => setActiveTab('manage-variants')}
                    >
                      <span className={styles.quickActionIcon} aria-hidden="true">
                        <Layers size={16} />
                      </span>
                      <span>
                        <span className={styles.quickActionTitle}>Edit Products &amp; Prices</span>
                        <span className={styles.quickActionDesc}>
                          Update names, ₹ prices, MRP, photos &amp; packs
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      className={styles.quickActionCard}
                      onClick={() => setActiveTab('bulk-sheet')}
                    >
                      <span className={styles.quickActionIcon} aria-hidden="true">
                        <Plus size={16} />
                      </span>
                      <span>
                        <span className={styles.quickActionTitle}>Add New Products</span>
                        <span className={styles.quickActionDesc}>
                          Launch single or multiple spices &amp; pickles
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      className={styles.quickActionCard}
                      onClick={() => setActiveTab('website-settings')}
                    >
                      <span className={styles.quickActionIcon} aria-hidden="true">
                        <Globe size={16} />
                      </span>
                      <span>
                        <span className={styles.quickActionTitle}>Website &amp; Banners</span>
                        <span className={styles.quickActionDesc}>
                          Edit hero banners, categories, shipping &amp; phone
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      className={styles.quickActionCard}
                      onClick={() => setActiveTab('csv-import')}
                    >
                      <span className={styles.quickActionIcon} aria-hidden="true">
                        <FileSpreadsheet size={16} />
                      </span>
                      <span>
                        <span className={styles.quickActionTitle}>CSV Bulk Import</span>
                        <span className={styles.quickActionDesc}>
                          Upload spreadsheet product catalogs at once
                        </span>
                      </span>
                    </button>
                  </div>

                  {healthInfo && (
                    <div className={styles.subSectionCard}>
                      <div className={styles.panelToolbar}>
                        <strong style={{ fontSize: 'var(--text-sm)' }}>Live System Health</strong>
                        <span
                          className={
                            healthInfo.database === 'connected' ? styles.pillOk : styles.pillWarn
                          }
                        >
                          {healthInfo.database === 'connected'
                            ? `Connected (${healthInfo.latencyMs ?? 0} ms)`
                            : 'Offline / Local'}
                        </span>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {/* =====================================================
              TAB 1: BULK ADD PRODUCTS
             ===================================================== */}
          {activeTab === 'bulk-sheet' && (
            <section className={styles.panelCard} aria-label="Bulk add product rows">
              <div className={styles.panelToolbar}>
                <div>
                  <h2 className={styles.panelTitle}>Add New Products &amp; Pack Variants</h2>
                  <p className={styles.mutedMeta}>
                    Create one or multiple spice powders, masalas, batters, or pickles with pack
                    sizes and pricing.
                  </p>
                </div>
                <div className={styles.toolbarActions}>
                  <button
                    type="button"
                    className={styles.miniIconBtn}
                    onClick={handleLoadSampleRows}
                  >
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
                              setDraftRows((prev) => prev.filter((r) => r.rowId !== row.rowId))
                            }
                          >
                            <Trash2 size={13} aria-hidden="true" /> Remove Row
                          </button>
                        )}
                      </div>
                    </div>

                    <div className={styles.twoColGrid}>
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
                            updateDraftField(
                              row.rowId,
                              'categorySlug',
                              e.target.value as CategorySlug,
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

                    <div className={styles.twoColGrid}>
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

          {/* =====================================================
              TAB 2: CSV BULK IMPORT
             ===================================================== */}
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
                  className={`${styles.textarea} ${styles.csvTextarea}`}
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
                            {parsed.input ? (
                              <span className={styles.pillOk}>Ready</span>
                            ) : (
                              <span className={styles.pillErr}>{parsed.errors.join(' ')}</span>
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
                <Button
                  onClick={handleImportValidCsv}
                  disabled={isSaving || validCsvInputs.length === 0}
                >
                  <Upload size={15} aria-hidden="true" />
                  {isSaving ? 'Importing...' : `Import ${validCsvInputs.length} Valid Product(s)`}
                </Button>
              </div>
            </section>
          )}

          {/* =====================================================
              TAB 3: EDIT PRODUCTS, PRICES & PACK VARIANTS
             ===================================================== */}
          {activeTab === 'manage-variants' && (
            <section className={styles.panelCard} aria-label="Manage products and prices">
              <div className={styles.panelToolbar}>
                <div>
                  <h2 className={styles.panelTitle}>
                    Catalog Products, Prices &amp; Pack Sizes ({filteredCatalog.length})
                  </h2>
                  <p className={styles.mutedMeta}>
                    Click <strong>Edit Product</strong> on any item to modify its name, category,
                    prices, MRP, pack sizes, image, description, or visibility badges.
                  </p>
                </div>

                <div className={styles.toolbarActions}>
                  <button
                    type="button"
                    className={styles.miniIconBtn}
                    onClick={() => setShowBulkVariantTool((prev) => !prev)}
                  >
                    <Layers size={14} aria-hidden="true" />
                    {showBulkVariantTool ? 'Hide Bulk Pack Tool' : 'Bulk Pack / Price Tool'}
                  </button>
                  <Button size="sm" onClick={() => setActiveTab('bulk-sheet')}>
                    <Plus size={14} aria-hidden="true" /> Add Product
                  </Button>
                </div>
              </div>

              {showBulkVariantTool && (
                <div className={styles.bulkVariantBox}>
                  <div className={styles.variantsHeader}>
                    <span className={styles.fieldLabel}>
                      Bulk Apply Pack Variant(s) to Selected Products ({selectedProductIds.length}{' '}
                      selected)
                    </span>
                    <button
                      type="button"
                      className={styles.miniIconBtn}
                      onClick={() =>
                        setBulkVariantRows((prev) => [...prev, createEmptyVariant('2 kg', '', '')])
                      }
                    >
                      <Plus size={13} aria-hidden="true" /> Add Variant Row
                    </button>
                  </div>

                  <VariantRowsEditor
                    rows={bulkVariantRows}
                    contextLabel="Bulk Variant"
                    onChange={(variantId, field, value) =>
                      setBulkVariantRows((prev) =>
                        prev.map((item) =>
                          item.id === variantId ? { ...item, [field]: value } : item,
                        ),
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
              )}

              <div className={styles.filterToolbar}>
                <div className={styles.searchInputWrap}>
                  <Search size={16} className={styles.searchIcon} aria-hidden="true" />
                  <input
                    className={`${styles.input} ${styles.searchInput}`}
                    placeholder="Search products by name, category, or SKU ID..."
                    aria-label="Filter catalog products"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                  />
                </div>

                <select
                  className={styles.select}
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

                {showBulkVariantTool ? (
                  <button
                    type="button"
                    className={styles.miniIconBtn}
                    onClick={handleSelectAllFiltered}
                  >
                    {filteredCatalog.length > 0 &&
                    filteredCatalog.every((p) => selectedProductIds.includes(p.id))
                      ? 'Unselect All'
                      : `Select All (${filteredCatalog.length})`}
                  </button>
                ) : (
                  <span className={styles.mutedMeta}>{filteredCatalog.length} items shown</span>
                )}
              </div>

              <div className={styles.draftList}>
                {filteredCatalog.map((product) => {
                  const checked = selectedProductIds.includes(product.id);

                  return (
                    <div key={product.id} className={styles.productManageRow}>
                      <div className={styles.productManageMain}>
                        {showBulkVariantTool ? (
                          <label className={styles.productManageLeft}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelectProduct(product.id)}
                              aria-label={`Select ${product.name}`}
                            />
                            <img src={product.image} alt="" className={styles.catalogThumb} />
                            <div>
                              <div
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  alignItems: 'center',
                                  gap: '6px',
                                }}
                              >
                                <strong>{product.name}</strong>
                                <span className={styles.mutedMeta}>
                                  ({product.id} • {product.category})
                                </span>
                                {product.featured && (
                                  <span className={styles.pillWarn}>Featured</span>
                                )}
                                {product.bestSeller && (
                                  <span className={styles.pillOk}>Best Seller</span>
                                )}
                              </div>
                              <div className={styles.variantChipList} style={{ marginTop: '5px' }}>
                                {(
                                  product.variants ?? [
                                    {
                                      label: product.packSize,
                                      price: product.price,
                                      mrp: product.mrp,
                                    },
                                  ]
                                ).map((v) => (
                                  <span key={v.label} className={styles.variantChip}>
                                    {v.label}: {formatINR(v.price)}
                                    {v.mrp && v.mrp > v.price ? ` (MRP ${formatINR(v.mrp)})` : ''}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </label>
                        ) : (
                          <div className={styles.productManageLeft}>
                            <img src={product.image} alt="" className={styles.catalogThumb} />
                            <div>
                              <div
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  alignItems: 'center',
                                  gap: '6px',
                                }}
                              >
                                <strong>{product.name}</strong>
                                <span className={styles.mutedMeta}>
                                  ({product.id} • {product.category})
                                </span>
                                {product.featured && (
                                  <span className={styles.pillWarn}>Featured</span>
                                )}
                                {product.bestSeller && (
                                  <span className={styles.pillOk}>Best Seller</span>
                                )}
                                {product.stockStatus === 'sample_limited' && (
                                  <span className={styles.pillErr}>Limited Batch</span>
                                )}
                              </div>
                              <div className={styles.variantChipList} style={{ marginTop: '5px' }}>
                                {(
                                  product.variants ?? [
                                    {
                                      label: product.packSize,
                                      price: product.price,
                                      mrp: product.mrp,
                                    },
                                  ]
                                ).map((v) => (
                                  <span key={v.label} className={styles.variantChip}>
                                    {v.label}: {formatINR(v.price)}
                                    {v.mrp && v.mrp > v.price ? ` (MRP ${formatINR(v.mrp)})` : ''}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        <div className={styles.toolbarActions}>
                          <button
                            type="button"
                            className={styles.miniIconBtn}
                            aria-label={`Edit ${product.name}`}
                            onClick={() => startInlineProductEdit(product)}
                          >
                            <Edit3 size={13} aria-hidden="true" />
                            Edit Product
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
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* =====================================================
              TAB 4: CUSTOMER ORDERS, ENQUIRIES & DB HEALTH
             ===================================================== */}
          {activeTab === 'orders-desk' && (
            <section className={styles.panelCard} aria-label="Orders and database health">
              <div className={styles.panelToolbar}>
                <div>
                  <h2 className={styles.panelTitle}>Customer Orders &amp; Enquiries</h2>
                  <p className={styles.mutedMeta}>
                    Filter orders, inspect delivery details, and update Cash on Delivery or Enquiry
                    statuses.
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.miniIconBtn}
                  onClick={() => void loadOrdersDesk()}
                >
                  <Activity size={14} aria-hidden="true" /> Refresh Orders
                </button>
              </div>

              <div className={styles.panelToolbar}>
                <div className={styles.filterChipBar} role="group" aria-label="Filter orders by status">
                  {(
                    [
                      ['all', 'All Orders'],
                      ['received', 'Received'],
                      ['confirmed', 'Confirmed'],
                      ['packed', 'Packed'],
                      ['dispatched', 'Dispatched'],
                      ['delivered', 'Delivered'],
                      ['cancelled', 'Cancelled'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={`${styles.filterChip} ${
                        orderStatusFilter === value ? styles.filterChipActive : ''
                      }`}
                      onClick={() => setOrderStatusFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className={styles.searchInputWrap} style={{ minWidth: '240px' }}>
                  <Search size={16} className={styles.searchIcon} aria-hidden="true" />
                  <input
                    className={`${styles.input} ${styles.searchInput}`}
                    placeholder="Search order ID, name, phone..."
                    aria-label="Search customer orders"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                  />
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <p className={styles.mutedMeta}>
                  {adminOrders.length === 0
                    ? 'No orders recorded in database yet.'
                    : 'No orders match the current status or search filter.'}
                </p>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Order Ref</th>
                        <th>Customer &amp; Delivery Address</th>
                        <th>Items Ordered</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((order) => (
                        <tr key={order.referenceId}>
                          <td>
                            <strong className="tabular-nums">{order.referenceId}</strong>
                            <div className={styles.mutedMeta}>
                              {order.paymentMethod === 'enquiry' ? 'Enquiry' : 'COD'} •{' '}
                              {new Date(order.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td>
                            <strong>{order.customer.fullName}</strong>
                            <div className={styles.mutedMeta}>
                              {order.customer.phone ? `${order.customer.phone} • ` : ''}
                              {order.customer.email}
                            </div>
                            <div className={styles.mutedMeta}>
                              {order.customer.address}, {order.customer.city},{' '}
                              {order.customer.state} - {order.customer.postalCode}
                            </div>
                          </td>
                          <td>
                            {order.items
                              .map((i) => `${i.name} (${i.variantLabel}) ×${i.quantity}`)
                              .join(', ')}
                          </td>
                          <td className="tabular-nums">
                            <strong>{formatINR(order.totalEstimate)}</strong>
                          </td>
                          <td>
                            <select
                              aria-label={`Status for ${order.referenceId}`}
                              className={`${styles.select} ${styles.tableSelect}`}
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

              <div className={styles.subSectionCard}>
                <h3 className={styles.subSectionTitle}>
                  Customer Enquiries ({adminEnquiries.length})
                </h3>
                {adminEnquiries.length === 0 ? (
                  <p className={styles.mutedMeta}>No contact form enquiries submitted yet.</p>
                ) : (
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Reference</th>
                          <th>From</th>
                          <th>Subject &amp; Message</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adminEnquiries.map((enq) => (
                          <tr key={enq.referenceId}>
                            <td>
                              <strong className="tabular-nums">{enq.referenceId}</strong>
                            </td>
                            <td>
                              <div>{enq.name}</div>
                              <div className={styles.mutedMeta}>{enq.email}</div>
                            </td>
                            <td>
                              <strong>{enq.subject}</strong>
                              <div className={styles.mutedMeta}>{enq.message}</div>
                            </td>
                            <td>
                              <select
                                aria-label={`Enquiry status for ${enq.referenceId}`}
                                className={`${styles.select} ${styles.tableSelect}`}
                                value={enq.status ?? 'new'}
                                onChange={(e) =>
                                  handleEnquiryStatusChange(enq.referenceId, e.target.value)
                                }
                              >
                                <option value="new">New</option>
                                <option value="in_progress">In Progress</option>
                                <option value="resolved">Resolved</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {healthInfo && (
                <div className={styles.bulkVariantBox}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 'var(--space-4)',
                      fontSize: 'var(--text-sm)',
                    }}
                  >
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
            </section>
          )}

          {/* =====================================================
              TAB 5: WEBSITE CONTENT, BANNERS, SHIPPING & CATEGORIES
             ===================================================== */}
          {activeTab === 'website-settings' && (
            <section className={styles.panelCard} aria-label="Website settings and categories">
              <div className={styles.panelToolbar}>
                <div>
                  <h2 className={styles.panelTitle}>Website Content, Shipping &amp; Categories</h2>
                  <p className={styles.mutedMeta}>
                    Modify store branding, shipping fees, contact details, homepage hero banners,
                    and product category cards live.
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.miniIconBtn}
                  onClick={async () => {
                    await resetSiteSettings();
                    setStatusMessage({
                      tone: 'info',
                      text: 'Restored default website branding, banners, shipping, and contact info.',
                    });
                  }}
                >
                  <RotateCcw size={13} aria-hidden="true" /> Reset Website Defaults
                </button>
              </div>

              <form onSubmit={handleSaveWebsiteSettings} className={styles.draftList}>
                <div className={styles.subSectionCard}>
                  <h3 className={styles.subSectionTitle}>1. Store Branding &amp; Shipping Rules</h3>
                  <div className={styles.twoColGrid}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-brand-name">
                        Store Brand Name
                      </label>
                      <input
                        id="site-brand-name"
                        className={styles.input}
                        value={settingsDraft.brandName}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({ ...prev, brandName: e.target.value }))
                        }
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-tagline">
                        Header Subtitle / Tagline
                      </label>
                      <input
                        id="site-tagline"
                        className={styles.input}
                        value={settingsDraft.tagline}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({ ...prev, tagline: e.target.value }))
                        }
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-free-shipping">
                        Free Shipping Threshold (₹)
                      </label>
                      <input
                        id="site-free-shipping"
                        type="number"
                        min={0}
                        className={styles.input}
                        value={settingsDraft.freeShippingThreshold}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            freeShippingThreshold: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-shipping-fee">
                        Standard Shipping Fee (₹)
                      </label>
                      <input
                        id="site-shipping-fee"
                        type="number"
                        min={0}
                        className={styles.input}
                        value={settingsDraft.demoShippingFee}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            demoShippingFee: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div className={styles.twoColGrid}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-brand-promise">
                        Footer Brand Description
                      </label>
                      <textarea
                        id="site-brand-promise"
                        className={styles.textarea}
                        value={settingsDraft.brandPromise}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({ ...prev, brandPromise: e.target.value }))
                        }
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-checkout-notice">
                        COD / Checkout Notice Text
                      </label>
                      <textarea
                        id="site-checkout-notice"
                        className={styles.textarea}
                        value={settingsDraft.demoNoticeShort}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            demoNoticeShort: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className={styles.subSectionCard}>
                  <h3 className={styles.subSectionTitle}>2. Store Contact &amp; Address Details</h3>
                  <div className={styles.twoColGrid}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-email">
                        Support Email
                      </label>
                      <input
                        id="site-email"
                        type="email"
                        className={styles.input}
                        value={settingsDraft.contact.email}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            contact: { ...prev.contact, email: e.target.value },
                          }))
                        }
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-phone">
                        Support Phone / WhatsApp
                      </label>
                      <input
                        id="site-phone"
                        className={styles.input}
                        value={settingsDraft.contact.phone}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            contact: { ...prev.contact, phone: e.target.value },
                          }))
                        }
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-addr1">
                        Store Address Line 1
                      </label>
                      <input
                        id="site-addr1"
                        className={styles.input}
                        value={settingsDraft.contact.addressLine1}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            contact: { ...prev.contact, addressLine1: e.target.value },
                          }))
                        }
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-addr2">
                        Store Address Line 2 (City / State / PIN)
                      </label>
                      <input
                        id="site-addr2"
                        className={styles.input}
                        value={settingsDraft.contact.addressLine2}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            contact: { ...prev.contact, addressLine2: e.target.value },
                          }))
                        }
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="site-hours">
                        Business Support Hours
                      </label>
                      <input
                        id="site-hours"
                        className={styles.input}
                        value={settingsDraft.contact.hours}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            contact: { ...prev.contact, hours: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className={styles.subSectionCard}>
                  <h3 className={styles.subSectionTitle}>
                    3. Home Page Hero Banner Slides ({settingsDraft.heroSlides.length})
                  </h3>
                  {settingsDraft.heroSlides.map((slide, sIdx) => (
                    <div key={slide.id} className={styles.inlineEditorBox}>
                      <span className={styles.draftBadge}>Banner Slide #{sIdx + 1}</span>
                      <div className={styles.twoColGrid}>
                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`slide-eyebrow-${sIdx}`}>
                            Eyebrow Badge
                          </label>
                          <input
                            id={`slide-eyebrow-${sIdx}`}
                            className={styles.input}
                            value={slide.eyebrow}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                heroSlides: prev.heroSlides.map((item, i) =>
                                  i === sIdx ? { ...item, eyebrow: e.target.value } : item,
                                ),
                              }))
                            }
                          />
                        </div>

                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`slide-headline-${sIdx}`}>
                            Banner Headline
                          </label>
                          <input
                            id={`slide-headline-${sIdx}`}
                            className={styles.input}
                            value={slide.headline}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                heroSlides: prev.heroSlides.map((item, i) =>
                                  i === sIdx ? { ...item, headline: e.target.value } : item,
                                ),
                              }))
                            }
                          />
                        </div>

                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`slide-image-${sIdx}`}>
                            Banner Image Path / URL
                          </label>
                          <input
                            id={`slide-image-${sIdx}`}
                            className={styles.input}
                            value={slide.image}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                heroSlides: prev.heroSlides.map((item, i) =>
                                  i === sIdx ? { ...item, image: e.target.value } : item,
                                ),
                              }))
                            }
                          />
                        </div>
                      </div>

                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel} htmlFor={`slide-desc-${sIdx}`}>
                          Banner Subtitle Copy
                        </label>
                        <input
                          id={`slide-desc-${sIdx}`}
                          className={styles.input}
                          value={slide.description}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              heroSlides: prev.heroSlides.map((item, i) =>
                                i === sIdx ? { ...item, description: e.target.value } : item,
                              ),
                            }))
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className={styles.publishBar}>
                  <span className={styles.mutedMeta}>
                    Updates apply immediately to Header, Home Banners, Cart Shipping, Contact Page &amp;
                    Footer.
                  </span>
                  <Button type="submit" disabled={isSaving}>
                    <Save size={15} aria-hidden="true" />
                    {isSaving ? 'Saving Settings...' : 'Save Website Settings'}
                  </Button>
                </div>
              </form>

              <div className={styles.subSectionCard}>
                <h3 className={styles.subSectionTitle}>
                  4. Storefront Categories ({categories.length})
                </h3>
                <div className={styles.draftList}>
                  {categories.map((cat) => {
                    const isCatOpen = editingCatSlug === cat.slug;
                    return (
                      <div key={cat.slug} className={styles.productManageRow}>
                        <div className={styles.productManageMain}>
                          <div className={styles.productManageLeft}>
                            <img src={cat.image} alt="" className={styles.previewThumb} />
                            <div>
                              <strong>{cat.name}</strong>{' '}
                              <span className={styles.mutedMeta}>({cat.slug})</span>
                              <div className={styles.mutedMeta}>{cat.shortDescription}</div>
                            </div>
                          </div>

                          <button
                            type="button"
                            className={styles.miniIconBtn}
                            onClick={() => {
                              if (isCatOpen) {
                                setEditingCatSlug(null);
                              } else {
                                setEditingCatSlug(cat.slug);
                                setCatDraft({
                                  name: cat.name,
                                  shortDescription: cat.shortDescription,
                                  intro: cat.intro,
                                  filterLabel: cat.filterLabel,
                                  image: cat.image,
                                });
                              }
                            }}
                          >
                            {isCatOpen ? 'Close' : 'Edit Category'}
                          </button>
                        </div>

                        {isCatOpen && (
                          <div className={styles.inlineEditorBox}>
                            <div className={styles.twoColGrid}>
                              <div className={styles.fieldGroup}>
                                <label className={styles.fieldLabel} htmlFor={`cat-name-${cat.slug}`}>
                                  Category Name
                                </label>
                                <input
                                  id={`cat-name-${cat.slug}`}
                                  className={styles.input}
                                  value={catDraft.name ?? ''}
                                  onChange={(e) =>
                                    setCatDraft((prev) => ({ ...prev, name: e.target.value }))
                                  }
                                />
                              </div>

                              <div className={styles.fieldGroup}>
                                <label className={styles.fieldLabel} htmlFor={`cat-img-${cat.slug}`}>
                                  Category Image Path / URL
                                </label>
                                <input
                                  id={`cat-img-${cat.slug}`}
                                  className={styles.input}
                                  value={catDraft.image ?? ''}
                                  onChange={(e) =>
                                    setCatDraft((prev) => ({ ...prev, image: e.target.value }))
                                  }
                                />
                              </div>
                            </div>

                            <div className={styles.fieldGroup}>
                              <label className={styles.fieldLabel} htmlFor={`cat-short-${cat.slug}`}>
                                Short Description
                              </label>
                              <input
                                id={`cat-short-${cat.slug}`}
                                className={styles.input}
                                value={catDraft.shortDescription ?? ''}
                                onChange={(e) =>
                                  setCatDraft((prev) => ({
                                    ...prev,
                                    shortDescription: e.target.value,
                                  }))
                                }
                              />
                            </div>

                            <div className={styles.fieldGroup}>
                              <label className={styles.fieldLabel} htmlFor={`cat-intro-${cat.slug}`}>
                                Category Page Intro Copy
                              </label>
                              <textarea
                                id={`cat-intro-${cat.slug}`}
                                className={styles.textarea}
                                value={catDraft.intro ?? ''}
                                onChange={(e) =>
                                  setCatDraft((prev) => ({ ...prev, intro: e.target.value }))
                                }
                              />
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                              <Button size="sm" onClick={() => handleSaveCategory(cat.slug)}>
                                <Save size={14} aria-hidden="true" /> Save Category
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* =====================================================
              TAB 6: OWNER-ONLY TEAM & ROLE ACCESS MANAGEMENT
             ===================================================== */}
          {activeTab === 'team-roles' && isAdmin && (
            <section className={styles.panelCard} aria-label="Team and role access management">
              <div>
                <h2 className={styles.panelTitle}>Add Shop Staff or Co-Admin Account</h2>
                <p className={styles.mutedMeta}>
                  Create verified logins for kitchen staff (`shop_staff`) or additional superadmins
                  (`admin`).
                </p>
              </div>

              <form onSubmit={handleCreateStaff} className={styles.draftCard}>
                <div className={styles.twoColGrid}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="staff-name">
                      Full Name *
                    </label>
                    <input
                      id="staff-name"
                      className={styles.input}
                      required
                      placeholder="e.g. Ramesh Kitchen Manager"
                      value={newStaffName}
                      onChange={(e) => setNewStaffName(e.target.value)}
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="staff-email">
                      Email Address *
                    </label>
                    <input
                      id="staff-email"
                      type="email"
                      className={styles.input}
                      required
                      placeholder="staff@sssmasala.in"
                      value={newStaffEmail}
                      onChange={(e) => setNewStaffEmail(e.target.value)}
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="staff-pass">
                      Password (min 8 chars) *
                    </label>
                    <input
                      id="staff-pass"
                      type="password"
                      className={styles.input}
                      required
                      minLength={8}
                      placeholder="Strong password"
                      value={newStaffPassword}
                      onChange={(e) => setNewStaffPassword(e.target.value)}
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
                      <option value="admin">Superadmin (`admin`)</option>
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
                              className={`${styles.select} ${styles.tableSelect}`}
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
      </div>

      {/* =====================================================
          OFFICIAL PRODUCT EDIT MODAL DIALOG
         ===================================================== */}
      {editingProduct && inlineEditForm && (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setEditingProductId(null);
              setInlineEditForm(null);
            }
          }}
        >
          <div
            className={styles.modalDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-product-modal-title"
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleWrap}>
                <img
                  src={
                    inlineEditForm.image || CATEGORY_DEFAULT_IMAGE[inlineEditForm.categorySlug]
                  }
                  alt=""
                  className={styles.previewThumb}
                />
                <div>
                  <h2 id="edit-product-modal-title" className={styles.modalTitle}>
                    Edit Product — {inlineEditForm.name || editingProduct.name}
                  </h2>
                  <span className={styles.modalSubtitle}>
                    SKU: {editingProduct.id} • Changes publish live across Storefront &amp; Database
                  </span>
                </div>
              </div>

              <button
                type="button"
                className={styles.modalCloseBtn}
                aria-label="Close product editor"
                onClick={() => {
                  setEditingProductId(null);
                  setInlineEditForm(null);
                }}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.modalBody}>
              <div className={styles.modalSection}>
                <span className={styles.modalSectionTitle}>1. Basic Information</span>
                <div className={styles.twoColGrid}>
                  <div className={styles.fieldGroup}>
                    <label
                      className={styles.fieldLabel}
                      htmlFor={`edit-name-${editingProduct.id}`}
                    >
                      Product Name *
                    </label>
                    <input
                      id={`edit-name-${editingProduct.id}`}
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
                    <label
                      className={styles.fieldLabel}
                      htmlFor={`edit-cat-${editingProduct.id}`}
                    >
                      Category *
                    </label>
                    <select
                      id={`edit-cat-${editingProduct.id}`}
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
                    <label
                      className={styles.fieldLabel}
                      htmlFor={`edit-sub-${editingProduct.id}`}
                    >
                      Subcategory
                    </label>
                    <input
                      id={`edit-sub-${editingProduct.id}`}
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

                  <div className={styles.fieldGroup}>
                    <label
                      className={styles.fieldLabel}
                      htmlFor={`edit-stock-${editingProduct.id}`}
                    >
                      Availability Status
                    </label>
                    <select
                      id={`edit-stock-${editingProduct.id}`}
                      aria-label={`Stock status for ${editingProduct.name}`}
                      className={styles.select}
                      value={inlineEditForm.stockStatus}
                      onChange={(e) =>
                        setInlineEditForm((prev) =>
                          prev
                            ? { ...prev, stockStatus: e.target.value as StockStatus }
                            : prev,
                        )
                      }
                    >
                      <option value="sample_in_stock">In Stock</option>
                      <option value="sample_limited">Limited Batch</option>
                    </select>
                  </div>
                </div>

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
                    Featured on Home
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
                    Best Seller Badge
                  </label>
                </div>
              </div>

              <div className={styles.modalSection}>
                <span className={styles.modalSectionTitle}>2. Media &amp; Copy</span>
                <div className={styles.fieldGroup}>
                  <label
                    className={styles.fieldLabel}
                    htmlFor={`edit-img-${editingProduct.id}`}
                  >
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
                      id={`edit-img-${editingProduct.id}`}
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
                      aria-label={`Custom image URL for ${editingProduct.name}`}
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

                <div className={styles.fieldGroup}>
                  <label
                    className={styles.fieldLabel}
                    htmlFor={`edit-desc-${editingProduct.id}`}
                  >
                    Product Description *
                  </label>
                  <textarea
                    id={`edit-desc-${editingProduct.id}`}
                    className={styles.textarea}
                    rows={3}
                    value={inlineEditForm.description}
                    onChange={(e) =>
                      setInlineEditForm((prev) =>
                        prev ? { ...prev, description: e.target.value } : prev,
                      )
                    }
                  />
                </div>
              </div>

              <div className={styles.modalSection}>
                <span className={styles.modalSectionTitle}>3. Ingredients, Storage &amp; Tags</span>
                <div className={styles.twoColGrid}>
                  <div className={styles.fieldGroup}>
                    <label
                      className={styles.fieldLabel}
                      htmlFor={`edit-ing-${editingProduct.id}`}
                    >
                      Ingredients (comma-separated)
                    </label>
                    <input
                      id={`edit-ing-${editingProduct.id}`}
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
                    <label
                      className={styles.fieldLabel}
                      htmlFor={`edit-stor-${editingProduct.id}`}
                    >
                      Storage Notes
                    </label>
                    <input
                      id={`edit-stor-${editingProduct.id}`}
                      className={styles.input}
                      value={inlineEditForm.storage}
                      onChange={(e) =>
                        setInlineEditForm((prev) =>
                          prev ? { ...prev, storage: e.target.value } : prev,
                        )
                      }
                    />
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label
                    className={styles.fieldLabel}
                    htmlFor={`edit-tags-${editingProduct.id}`}
                  >
                    Search Tags (comma-separated)
                  </label>
                  <input
                    id={`edit-tags-${editingProduct.id}`}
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

              <div className={styles.modalSection}>
                <div className={styles.variantsHeader}>
                  <span className={styles.modalSectionTitle}>
                    4. Pack Sizes, Prices (₹) &amp; MRP (₹)
                  </span>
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

                <VariantRowsEditor
                  rows={inlineEditForm.variants}
                  contextLabel={editingProduct.name}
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
              </div>
            </div>

            <div className={styles.modalFooter}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEditingProductId(null);
                  setInlineEditForm(null);
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => saveInlineProductEdit(editingProduct.id)}
                disabled={isSaving}
              >
                <Save size={14} aria-hidden="true" />
                {isSaving ? 'Saving...' : 'Save Product Changes'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
