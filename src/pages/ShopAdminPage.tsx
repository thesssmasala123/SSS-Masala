import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  CheckSquare,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { formatDateTimeIST, formatExpectedDelivery } from '../utils/formatOrderTiming';
import { formatINR } from '../utils/formatCurrency';
import { playOrderReceivedSound, unlockNotificationAudio } from '../utils/notificationSound';
import { buildWhatsAppUrl } from '../utils/whatsapp';
import styles from './ShopAdminPage.module.css';

type MainTab = 'overview' | 'products' | 'orders' | 'notifications' | 'settings';
const ADMIN_SOUND_STORAGE_KEY = 'sss_admin_sound_enabled';
const ADMIN_SEEN_ORDERS_KEY = 'sss_admin_seen_order_ids';
type ProductsSubTab = 'catalog' | 'add' | 'categories' | 'csv';
type OrdersSubTab = 'orders' | 'enquiries';
type SettingsSubTab = 'general' | 'contact' | 'banners' | 'categories' | 'team';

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
  gallery: string[];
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
  gallery: string[];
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

function getCategoryDefaultImage(slug: string): string {
  return CATEGORY_DEFAULT_IMAGE[slug] ?? '/images/products/mirchi-powder.jpg';
}

function createEmptyDraftRow(categorySlug: CategorySlug = 'spice-powders'): DraftProductRow {
  return {
    rowId: createUid('row'),
    name: '',
    categorySlug,
    description: '',
    ingredientsText: '',
    image: '',
    gallery: [],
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

function readGalleryImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WebP).'));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('Please choose an image smaller than 15 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read the selected gallery photo.'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('Selected file was empty.'));
        return;
      }

      // Skip canvas resize for SVGs or environments without full 2D canvas (e.g. unit tests)
      if (file.type === 'image/svg+xml' || typeof Image === 'undefined') {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 900;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function normalizeGallerySelection(
  primaryImage: string,
  galleryList: string[] | undefined,
  fallbackImage = '',
): string[] {
  const items = [primaryImage, ...(galleryList ?? [])]
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
  const unique = Array.from(new Set(items)).slice(0, 12);
  if (unique.length > 0) return unique;
  return fallbackImage ? [fallbackImage] : [];
}

function ProductImageField({
  selectId,
  value,
  gallery,
  fallbackImage,
  customAriaLabel,
  onChangeGallery,
  onError,
  allowEmpty = false,
}: {
  selectId: string;
  value: string;
  gallery?: string[];
  fallbackImage: string;
  customAriaLabel: string;
  onChangeGallery: (nextPrimary: string, nextGallery: string[]) => void;
  onError?: (msg: string) => void;
  allowEmpty?: boolean;
  showThumb?: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const appendFileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlMode, setUrlMode] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [customUrlDraft, setCustomUrlDraft] = useState('');

  const safeValue = typeof value === 'string' ? value : '';
  const activeGallery = normalizeGallerySelection(
    safeValue,
    gallery,
    allowEmpty ? '' : fallbackImage,
  );
  const isGalleryData = activeGallery.some((src) => src.startsWith('data:image/'));

  const commitGallery = (nextPrimary: string, nextList: string[]) => {
    const deduped = Array.from(new Set(nextList.map((s) => s.trim()).filter(Boolean))).slice(0, 12);
    if (deduped.length === 0) {
      if (allowEmpty) {
        onChangeGallery('', []);
        return;
      }
      onChangeGallery(fallbackImage, [fallbackImage]);
      return;
    }
    const resolvedPrimary = nextPrimary.trim() || deduped[0];
    const ordered = [resolvedPrimary, ...deduped.filter((s) => s !== resolvedPrimary)];
    onChangeGallery(resolvedPrimary, ordered);
  };

  const handleGalleryFiles = async (e: ChangeEvent<HTMLInputElement>, forceAppend: boolean) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (fileList.length === 0) return;

    const uploadedUrls: string[] = [];
    for (const file of fileList) {
      try {
        const dataUrl = await readGalleryImageAsDataUrl(file);
        if (dataUrl) uploadedUrls.push(dataUrl);
      } catch (err) {
        onError?.(err instanceof Error ? err.message : 'Unable to upload image from gallery.');
        if (uploadedUrls.length === 0) return;
      }
    }
    if (uploadedUrls.length === 0) return;

    setUrlMode(false);
    const isSingleNonData =
      !allowEmpty && activeGallery.length <= 1 && !activeGallery[0]?.startsWith('data:image/');
    if (!forceAppend && isSingleNonData) {
      commitGallery(uploadedUrls[0], uploadedUrls);
    } else {
      const merged = [...activeGallery, ...uploadedUrls];
      commitGallery(merged[0], merged);
    }
  };

  const handleToggleStorePreset = (presetPath: string) => {
    const alreadyAdded = activeGallery.includes(presetPath);
    if (alreadyAdded) {
      if (!allowEmpty && activeGallery.length <= 1) return;
      const remaining = activeGallery.filter((src) => src !== presetPath);
      commitGallery(remaining[0] ?? '', remaining);
      return;
    }
    if (activeGallery.length >= 12) {
      onError?.('Maximum 12 photos allowed per product.');
      return;
    }
    const merged = [...activeGallery, presetPath];
    commitGallery(merged[0], merged);
  };

  const handleAddCustomUrl = () => {
    const trimmed = customUrlDraft.trim();
    if (!trimmed) return;
    if (activeGallery.length >= 12) {
      onError?.('Maximum 12 photos allowed per product.');
      return;
    }
    commitGallery(activeGallery[0] ?? trimmed, [...activeGallery, trimmed]);
    setCustomUrlDraft('');
    setUrlMode(false);
  };

  return (
    <div className={styles.photoStudioCard}>
      <div className={styles.photoStudioTopBar}>
        <div className={styles.photoStudioMeta}>
          <span className={styles.photoStudioCount}>
            Attached Photos ({activeGallery.length}/12)
          </span>
          {isGalleryData && (
            <span className={styles.galleryReadyPill}>Gallery photo selected</span>
          )}
        </div>

        <div className={styles.photoStudioActions}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className={styles.hiddenFileInput}
            aria-label={`Upload gallery image for ${customAriaLabel}`}
            onChange={(e) => void handleGalleryFiles(e, false)}
          />
          <input
            ref={appendFileInputRef}
            type="file"
            accept="image/*"
            multiple
            className={styles.hiddenFileInput}
            aria-label={`Add additional gallery images for ${customAriaLabel}`}
            onChange={(e) => void handleGalleryFiles(e, true)}
          />

          <button
            type="button"
            className={styles.studioPrimaryBtn}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} aria-hidden="true" />
            <span>Upload from Gallery</span>
          </button>

          <button
            id={selectId}
            type="button"
            className={`${styles.studioSecondaryBtn} ${catalogOpen ? styles.studioBtnActive : ''}`}
            aria-expanded={catalogOpen}
            onClick={() => setCatalogOpen((prev) => !prev)}
          >
            <Layers size={14} aria-hidden="true" />
            <span>{catalogOpen ? 'Hide Store Photos' : 'Browse Store Photos'}</span>
          </button>

          <button
            type="button"
            className={`${styles.studioGhostBtn} ${urlMode ? styles.studioBtnActive : ''}`}
            onClick={() => setUrlMode((prev) => !prev)}
          >
            <span>Custom URL</span>
          </button>
        </div>
      </div>

      {urlMode && (
        <div className={styles.customUrlAddRow}>
          <input
            className={styles.input}
            aria-label={customAriaLabel}
            placeholder="https://... or /images/products/..."
            value={customUrlDraft}
            onChange={(e) => setCustomUrlDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomUrl();
              }
            }}
          />
          <button
            type="button"
            className={styles.galleryPickerBtn}
            onClick={handleAddCustomUrl}
          >
            <Plus size={14} aria-hidden="true" /> Add URL
          </button>
        </div>
      )}

      {catalogOpen && (
        <div
          className={styles.storePhotoPickerPanel}
          role="region"
          aria-label={`Store photos picker for ${customAriaLabel}`}
        >
          <div className={styles.storePhotoPickerHeader}>
            <span className={styles.storePhotoPickerTitle}>
              Tap photos to add or remove from this product
            </span>
            <button
              type="button"
              className={styles.galleryClearBtn}
              onClick={() => setCatalogOpen(false)}
            >
              Done
            </button>
          </div>
          <div className={styles.storePhotoGrid}>
            {STORE_IMAGE_PRESETS.map((preset) => {
              const selected = activeGallery.includes(preset.path);
              return (
                <button
                  key={preset.path}
                  type="button"
                  className={`${styles.storePhotoOption} ${
                    selected ? styles.storePhotoOptionSelected : ''
                  }`}
                  aria-pressed={selected}
                  onClick={() => handleToggleStorePreset(preset.path)}
                >
                  <img src={preset.path} alt="" className={styles.storePhotoThumb} />
                  <span className={styles.storePhotoLabel}>{preset.label}</span>
                  {selected && <span className={styles.storePhotoCheck}>Added</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className={styles.attachedGalleryGrid}>
        {activeGallery.map((imgSrc, imgIdx) => (
          <div
            key={`${imgSrc.slice(0, 48)}-${imgIdx}`}
            className={`${styles.attachedPhotoTile} ${
              imgIdx === 0 ? styles.attachedPhotoTileCover : ''
            }`}
          >
            <img src={imgSrc} alt={`Product view ${imgIdx + 1}`} className={styles.multiGalleryImg} />
            {imgIdx === 0 ? (
              <span className={styles.multiGalleryCoverBadge}>Cover</span>
            ) : (
              <button
                type="button"
                className={styles.multiGalleryPromoteBtn}
                onClick={() => commitGallery(imgSrc, activeGallery)}
              >
                Make Cover
              </button>
            )}
            {(allowEmpty || activeGallery.length > 1) && (
              <button
                type="button"
                className={styles.multiGalleryRemoveBtn}
                aria-label={`Remove product image ${imgIdx + 1}`}
                onClick={() => {
                  const remaining = activeGallery.filter((_, i) => i !== imgIdx);
                  const nextMain = remaining[0] ?? '';
                  commitGallery(nextMain, remaining);
                }}
              >
                <X size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        ))}

        {activeGallery.length < 12 && (
          <button
            type="button"
            className={styles.addMoreTileBtn}
            onClick={() => appendFileInputRef.current?.click()}
          >
            <Plus size={18} aria-hidden="true" />
            <span>Add Photos</span>
          </button>
        )}
      </div>

      {activeGallery.length === 0 && (
        <span className={styles.photoEmptyHint}>
          Add photos via Add Photos, Upload from Gallery, or Browse Store Photos, then choose which photo is Cover using Make Cover.
        </span>
      )}

      {(isGalleryData || (allowEmpty && activeGallery.length > 0)) && (
        <div className={styles.galleryResetBar}>
          <button
            type="button"
            className={styles.galleryClearBtn}
            onClick={() => {
              setUrlMode(false);
              commitGallery('', allowEmpty ? [] : [fallbackImage]);
            }}
          >
            {allowEmpty ? 'Clear all photos' : 'Reset to default image'}
          </button>
        </div>
      )}
    </div>
  );
}

function CategorySelectField({
  selectId,
  value,
  categories,
  onSelectCategory,
  onCreateCategory,
  onError,
}: {
  selectId: string;
  value: CategorySlug;
  categories: CategoryInfo[];
  onSelectCategory: (slug: CategorySlug) => void;
  onCreateCategory: (
    name: string,
  ) => Promise<{ ok: boolean; category?: CategoryInfo; error?: string }>;
  onError?: (msg: string) => void;
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      onError?.('Enter a category name first.');
      return;
    }
    setIsSubmitting(true);
    const res = await onCreateCategory(trimmed);
    setIsSubmitting(false);
    if (!res.ok || !res.category) {
      onError?.(res.error ?? 'Unable to create category.');
      return;
    }
    onSelectCategory(res.category.slug);
    setNewName('');
    setIsCreating(false);
  };

  return (
    <div className={styles.imagePickerWrap}>
      <div className={styles.imageRow}>
        <select
          id={selectId}
          className={styles.select}
          value={value}
          onChange={(e) => {
            if (e.target.value === '__new_category__') {
              setIsCreating(true);
            } else {
              onSelectCategory(e.target.value as CategorySlug);
            }
          }}
        >
          {categories.map((cat) => (
            <option key={cat.slug} value={cat.slug}>
              {cat.name}
            </option>
          ))}
          <option value="__new_category__">+ Create New Category...</option>
        </select>

        <button
          type="button"
          className={styles.galleryPickerBtn}
          aria-expanded={isCreating}
          onClick={() => setIsCreating((prev) => !prev)}
        >
          <Plus size={14} aria-hidden="true" />
          <span>New</span>
        </button>
      </div>

      {isCreating && (
        <div className={styles.newCategoryBar}>
          <input
            className={styles.input}
            aria-label="New category name"
            placeholder="New category name (e.g. Dry Fruits)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleCreate();
              } else if (e.key === 'Escape') {
                setIsCreating(false);
                setNewName('');
              }
            }}
          />
          <div className={styles.newCategoryActions}>
            <button
              type="button"
              className={styles.newCategoryCreateBtn}
              disabled={isSubmitting}
              onClick={() => void handleCreate()}
            >
              {isSubmitting ? 'Adding...' : 'Create'}
            </button>
            <button
              type="button"
              className={styles.galleryClearBtn}
              onClick={() => {
                setIsCreating(false);
                setNewName('');
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function VariantRowsEditor({
  rows,
  contextLabel,
  onChange,
  onRemove,
  showDiscountPreview = false,
}: {
  rows: DraftVariantRow[];
  contextLabel: string;
  onChange: (variantId: string, field: 'label' | 'price' | 'mrp', value: string) => void;
  onRemove: (variantId: string) => void;
  showDiscountPreview?: boolean;
}) {
  return (
    <div className={styles.variantRows}>
      <div
        className={`${styles.variantColHeaders} ${
          showDiscountPreview ? styles.variantColHeadersWide : ''
        }`}
        aria-hidden="true"
      >
        <span>Pack Size</span>
        <span>Selling Price (₹)</span>
        <span>MRP (₹ optional)</span>
        {showDiscountPreview && <span>Status</span>}
        <span />
      </div>
      {rows.map((variant, vIdx) => {
        const priceNum = Number(variant.price);
        const mrpNum = variant.mrp.trim() ? Number(variant.mrp) : 0;
        const discountPct =
          Number.isFinite(priceNum) && priceNum > 0 && Number.isFinite(mrpNum) && mrpNum > priceNum
            ? Math.round(((mrpNum - priceNum) / mrpNum) * 100)
            : 0;
        const mrpIgnored =
          Number.isFinite(priceNum) && priceNum > 0 && Number.isFinite(mrpNum) && mrpNum > 0 && mrpNum <= priceNum;

        return (
          <div
            key={variant.id}
            className={`${styles.variantRow} ${
              showDiscountPreview ? styles.variantRowWide : ''
            }`}
          >
            <div className={styles.variantCell}>
              <span className={styles.variantMobileLabel} aria-hidden="true">
                Pack Size
              </span>
              <input
                className={styles.input}
                aria-label={`${contextLabel} variant ${vIdx + 1} pack size`}
                placeholder="e.g. 250 g"
                value={variant.label}
                onChange={(e) => onChange(variant.id, 'label', e.target.value)}
              />
            </div>
            <div className={styles.variantCell}>
              <span className={styles.variantMobileLabel} aria-hidden="true">
                Selling Price (₹)
              </span>
              <input
                className={styles.input}
                type="number"
                min={1}
                aria-label={`${contextLabel} variant ${vIdx + 1} selling price`}
                placeholder="Price ₹"
                value={variant.price}
                onChange={(e) => onChange(variant.id, 'price', e.target.value)}
              />
            </div>
            <div className={styles.variantCell}>
              <span className={styles.variantMobileLabel} aria-hidden="true">
                MRP (₹ optional)
              </span>
              <input
                className={styles.input}
                type="number"
                min={0}
                aria-label={`${contextLabel} variant ${vIdx + 1} MRP`}
                placeholder="Optional ₹"
                value={variant.mrp}
                onChange={(e) => onChange(variant.id, 'mrp', e.target.value)}
              />
            </div>
            {showDiscountPreview && (
              <span
                className={
                  discountPct > 0
                    ? styles.variantStatusGreen
                    : mrpIgnored
                      ? styles.variantStatusWarn
                      : styles.variantStatusMuted
                }
              >
                {discountPct > 0
                  ? `${discountPct}% OFF`
                  : mrpIgnored
                    ? 'MRP ≤ Price'
                    : 'Standard'}
              </span>
            )}
            {rows.length > 1 ? (
              <button
                type="button"
                className={styles.dangerBtn}
                onClick={() => onRemove(variant.id)}
                aria-label={`Remove ${contextLabel} variant ${variant.label || vIdx + 1}`}
              >
                <Trash2 size={13} aria-hidden="true" />
              </button>
            ) : (
              <span />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ShopAdminPage() {
  usePageMeta({
    title: 'Store Admin — Superadmin Console',
    description:
      'Manage products, prices, customer orders, enquiries, storefront settings, and team roles.',
    noIndex: true,
  });

  const navigate = useNavigate();
  const {
    categories,
    products,
    dataSource,
    customProductCount,
    addBulkProducts,
    updateProduct,
    createCategory,
    updateCategory,
    deleteCategory,
    applyBulkVariants,
    deleteProduct,
    resetCustomCatalogue,
  } = useCatalogue();
  const { user, isAdmin, logout } = useAuth();
  const { settings, updateSiteSettings, resetSiteSettings } = useSiteSettings();
  const { showToast } = useToast();

  const [mainTab, setMainTab] = useState<MainTab>('overview');
  const [productsSubTab, setProductsSubTab] = useState<ProductsSubTab>('catalog');
  const [ordersSubTab, setOrdersSubTab] = useState<OrdersSubTab>('orders');
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('general');

  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [togglingStockId, setTogglingStockId] = useState<string | null>(null);
  const [quickCatName, setQuickCatName] = useState('');
  const [confirmDeleteCatSlug, setConfirmDeleteCatSlug] = useState<string | null>(null);

  // Orders & DB state
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [adminEnquiries, setAdminEnquiries] = useState<EnquiryRecord[]>([]);
  const [healthInfo, setHealthInfo] = useState<HealthSummary | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [deliveryDateDrafts, setDeliveryDateDrafts] = useState<Record<string, string>>({});
  const [deliveryTimeDrafts, setDeliveryTimeDrafts] = useState<Record<string, string>>({});
  const [savingDeliveryId, setSavingDeliveryId] = useState<string | null>(null);

  // Order Received Sound & Notification Alert state
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(ADMIN_SOUND_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [seenOrderIds, setSeenOrderIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(ADMIN_SEEN_ORDERS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : [];
    } catch {
      return [];
    }
  });
  const [liveOrderAlert, setLiveOrderAlert] = useState<OrderRecord | null>(null);
  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Website & Category drafts
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(settings);
  const [editingCatSlug, setEditingCatSlug] = useState<CategorySlug | null>(null);
  const [catDraft, setCatDraft] = useState<Partial<CategoryInfo>>({});

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  // Team state
  const [staffUsers, setStaffUsers] = useState<AuthUser[]>([]);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'shop_staff' | 'admin'>('shop_staff');

  const markOrderSeen = useCallback((referenceId: string) => {
    setSeenOrderIds((prev) => {
      if (prev.includes(referenceId)) return prev;
      const next = [...prev, referenceId].slice(-250);
      try {
        window.localStorage.setItem(ADMIN_SEEN_ORDERS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    setLiveOrderAlert((prev) => (prev?.referenceId === referenceId ? null : prev));
  }, []);

  const markAllOrdersSeen = useCallback(() => {
    const next = adminOrders.map((o) => o.referenceId).slice(0, 250);
    setSeenOrderIds(next);
    setLiveOrderAlert(null);
    try {
      window.localStorage.setItem(ADMIN_SEEN_ORDERS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, [adminOrders]);

  const handleToggleSound = () => {
    unlockNotificationAudio();
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ADMIN_SOUND_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (next) {
        playOrderReceivedSound();
        showToast('Order alert sound enabled');
      } else {
        showToast('Order alert sound muted');
      }
      return next;
    });
  };

  const handleTestSound = () => {
    unlockNotificationAudio();
    playOrderReceivedSound();
    showToast('Played order received chime');
  };

  const loadOrdersDesk = useCallback(async () => {
    try {
      const [ordersRes, enqRes, healthRes] = await Promise.all([
        fetch('/api/orders/all', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/contact/all', { credentials: 'include' }),
        fetch('/api/health', { credentials: 'include' }),
      ]);
      if (ordersRes.ok) {
        const j = (await ordersRes.json()) as { orders?: OrderRecord[] };
        const nextOrders = Array.isArray(j.orders) ? j.orders : [];
        if (knownOrderIdsRef.current === null) {
          knownOrderIdsRef.current = new Set(nextOrders.map((o) => o.referenceId));
        } else {
          const newlyArrived = nextOrders.filter(
            (o) => !knownOrderIdsRef.current?.has(o.referenceId),
          );
          for (const order of nextOrders) {
            knownOrderIdsRef.current.add(order.referenceId);
          }
          if (newlyArrived.length > 0) {
            const latest = newlyArrived[0];
            setLiveOrderAlert(latest);
            if (soundEnabledRef.current) {
              playOrderReceivedSound();
            }
            showToast(`New order received: ${latest.referenceId}`);
          }
        }
        setAdminOrders(nextOrders);
        setDeliveryDateDrafts((prev) => {
          const next = { ...prev };
          for (const order of nextOrders) {
            if (next[order.referenceId] === undefined) {
              next[order.referenceId] = order.expectedDeliveryDate ?? '';
            }
          }
          return next;
        });
        setDeliveryTimeDrafts((prev) => {
          const next = { ...prev };
          for (const order of nextOrders) {
            if (next[order.referenceId] === undefined) {
              next[order.referenceId] = order.expectedDeliveryTime ?? '';
            }
          }
          return next;
        });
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
  }, [showToast]);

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
    void loadOrdersDesk();
    const pollTimer = window.setInterval(() => {
      void loadOrdersDesk();
    }, 10000);
    return () => window.clearInterval(pollTimer);
  }, [loadOrdersDesk]);

  useEffect(() => {
    const unlock = () => unlockNotificationAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (mainTab === 'settings' && settingsSubTab === 'team' && isAdmin) {
      void loadTeamUsers();
    }
  }, [mainTab, settingsSubTab, isAdmin, loadTeamUsers]);

  const unreadNotificationOrders = useMemo(
    () => adminOrders.filter((o) => !seenOrderIds.includes(o.referenceId)),
    [adminOrders, seenOrderIds],
  );

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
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
    const data = (await res.json().catch(() => ({}))) as { order?: OrderRecord };
    setAdminOrders((prev) =>
      prev.map((o) =>
        o.referenceId === referenceId
          ? data.order ?? { ...o, status: nextStatus, updatedAt: new Date().toISOString() }
          : o,
      ),
    );
    showToast(`Order ${referenceId} marked ${nextStatus}`);
  };

  const handleSaveExpectedDelivery = async (referenceId: string) => {
    const rawDraftDate = (deliveryDateDrafts[referenceId] ?? '').trim();
    const rawDraftTime = (deliveryTimeDrafts[referenceId] ?? '').trim();
    if (rawDraftDate && !/^\d{4}-\d{2}-\d{2}$/.test(rawDraftDate)) {
      setStatusMessage({
        tone: 'error',
        text: 'Please choose a valid delivery date before saving.',
      });
      return;
    }
    if (rawDraftTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(rawDraftTime)) {
      setStatusMessage({
        tone: 'error',
        text: 'Please choose a valid delivery time before saving.',
      });
      return;
    }

    const normalizedDate = rawDraftDate || null;
    const normalizedTime = normalizedDate ? rawDraftTime || null : null;
    setSavingDeliveryId(referenceId);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(referenceId)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          expectedDeliveryDate: normalizedDate,
          expectedDeliveryTime: normalizedTime,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setStatusMessage({
          tone: 'error',
          text: err.error ?? 'Failed updating expected delivery schedule.',
        });
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { order?: OrderRecord };
      const savedDate = data.order?.expectedDeliveryDate ?? normalizedDate;
      const savedTime = data.order?.expectedDeliveryTime ?? normalizedTime;

      setAdminOrders((prev) =>
        prev.map((o) =>
          o.referenceId === referenceId
            ? {
                ...o,
                expectedDeliveryDate: savedDate,
                expectedDeliveryTime: savedTime,
                updatedAt: data.order?.updatedAt ?? new Date().toISOString(),
              }
            : o,
        ),
      );
      setDeliveryDateDrafts((prev) => ({
        ...prev,
        [referenceId]: savedDate ?? '',
      }));
      setDeliveryTimeDrafts((prev) => ({
        ...prev,
        [referenceId]: savedTime ?? '',
      }));
      showToast(
        savedDate
          ? `Expected delivery saved for ${referenceId}`
          : `Cleared expected delivery schedule for ${referenceId}`,
      );
    } finally {
      setSavingDeliveryId(null);
    }
  };

  const renderExpectedDeliveryControl = (order: OrderRecord, ariaLabel: string) => {
    const savedDate = order.expectedDeliveryDate ?? '';
    const savedTime = order.expectedDeliveryTime ?? '';
    const draftDate = deliveryDateDrafts[order.referenceId] ?? savedDate;
    const draftTime = deliveryTimeDrafts[order.referenceId] ?? savedTime;
    const isDirty = draftDate !== savedDate || draftTime !== savedTime;
    const isCurrentlySaving = savingDeliveryId === order.referenceId;
    const formattedCustomerSchedule = formatExpectedDelivery(savedDate, savedTime);

    return (
      <div className={styles.dateCellWrap}>
        <div className={styles.dateSaveRow}>
          <input
            type="date"
            aria-label={ariaLabel}
            className={styles.tableDateInput}
            value={draftDate}
            onChange={(e) =>
              setDeliveryDateDrafts((prev) => ({
                ...prev,
                [order.referenceId]: e.target.value,
              }))
            }
          />
          <input
            type="time"
            aria-label={`Expected delivery time for ${order.referenceId}`}
            className={styles.tableTimeInput}
            value={draftTime}
            onChange={(e) =>
              setDeliveryTimeDrafts((prev) => ({
                ...prev,
                [order.referenceId]: e.target.value,
              }))
            }
          />
          <button
            type="button"
            className={`${styles.dateSaveBtn} ${
              !isDirty && savedDate ? styles.dateSaveBtnSaved : ''
            }`}
            disabled={isCurrentlySaving || (!draftDate && !savedDate && !draftTime && !savedTime)}
            aria-label={`Save expected delivery for ${order.referenceId}`}
            onClick={() => void handleSaveExpectedDelivery(order.referenceId)}
          >
            {isCurrentlySaving ? 'Saving...' : isDirty || !savedDate ? 'Save' : 'Saved ✓'}
          </button>
        </div>
        <span className={savedDate ? styles.savedDateMeta : styles.mutedText}>
          {formattedCustomerSchedule ? `Customer sees: ${formattedCustomerSchedule}` : 'Not set'}
        </span>
      </div>
    );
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

  // Manual Add State
  const [draftRows, setDraftRows] = useState<DraftProductRow[]>(() => [
    createEmptyDraftRow('masalas'),
  ]);

  // CSV State
  const [csvText, setCsvText] = useState('');

  // Catalog & Bulk Variant State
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
  const [modalError, setModalError] = useState<string | null>(null);
  const [previewVariantIdx, setPreviewVariantIdx] = useState(0);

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
        setModalError(null);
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

      const resolvedPrimaryImage =
        (row.image ?? '').trim() ||
        row.gallery?.[0] ||
        getCategoryDefaultImage(row.categorySlug);
      const resolvedGallery = normalizeGallerySelection(
        resolvedPrimaryImage,
        row.gallery,
        resolvedPrimaryImage,
      );

      readyInputs.push({
        name: row.name.trim(),
        categorySlug: row.categorySlug,
        description: row.description.trim() || undefined,
        ingredients: row.ingredientsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        image: resolvedGallery[0],
        gallery: resolvedGallery,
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

  /* ---------------- Product Draft & CSV Handlers ---------------- */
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
          return {
            ...row,
            categorySlug: nextCat,
          };
        }
        return { ...row, [key]: value };
      }),
    );
  };

  const updateDraftGallery = (rowId: string, nextPrimary: string, nextGallery: string[]) => {
    setDraftRows((prev) =>
      prev.map((row) =>
        row.rowId === rowId ? { ...row, image: nextPrimary, gallery: nextGallery } : row,
      ),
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
        gallery: ['/images/products/biryani-masala.jpg'],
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
        gallery: ['/images/products/mango-pickle.jpg'],
        featured: true,
        variants: [
          createEmptyVariant('250 g', '195', '220'),
          createEmptyVariant('500 g', '365', '410'),
          createEmptyVariant('1 kg', '690', '760'),
        ],
      },
    ]);
    setStatusMessage({
      tone: 'info',
      text: 'Loaded 2 sample products with pack sizes. Edit or click Publish.',
    });
  };

  const handlePublishDraftRows = async () => {
    if (validatedDrafts.incompleteRowNumbers.length > 0) {
      setStatusMessage({
        tone: 'error',
        text: `Product ${validatedDrafts.incompleteRowNumbers.join(', ')} needs both a name and at least one pack price.`,
      });
      return;
    }
    if (validatedDrafts.readyInputs.length === 0) {
      setStatusMessage({
        tone: 'error',
        text: 'Enter a product name and pack price before publishing.',
      });
      return;
    }

    setIsSaving(true);
    const result = await addBulkProducts(validatedDrafts.readyInputs);
    setIsSaving(false);

    if (!result.ok) {
      setStatusMessage({
        tone: 'error',
        text: result.error ?? 'Failed to add products.',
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
    setProductsSubTab('catalog');
  };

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
        text: 'No valid CSV rows found to import.',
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
    setProductsSubTab('catalog');
  };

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
        text: 'Select at least one product to apply pack variants.',
      });
      return;
    }
    if (parsedVariants.length === 0) {
      setStatusMessage({
        tone: 'error',
        text: 'Add at least one pack label with a positive price.',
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
    setModalError(null);
    setPreviewVariantIdx(0);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0 });
    }
    const sourceVariants =
      product.variants && product.variants.length > 0
        ? product.variants
        : [{ label: product.packSize, price: product.price, mrp: product.mrp }];
    const initialGallery = normalizeGallerySelection(
      product.image,
      product.gallery,
      product.image,
    );
    setInlineEditForm({
      name: product.name,
      categorySlug: product.categorySlug,
      subcategory: product.subcategory ?? '',
      description: product.description,
      ingredientsText: product.ingredients.join(', '),
      storage: product.storage ?? '',
      tagsText: (product.tags ?? []).join(', '),
      image: initialGallery[0],
      gallery: initialGallery,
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
    setModalError(null);

    const trimmedName = inlineEditForm.name.trim();
    if (!trimmedName) {
      setModalError('Product name cannot be empty.');
      return;
    }

    const trimmedDesc = inlineEditForm.description.trim();
    if (!trimmedDesc) {
      setModalError('Product description cannot be empty.');
      return;
    }

    const parsed = toProductVariants(inlineEditForm.variants);
    if (parsed.length === 0 || parsed.length !== inlineEditForm.variants.length) {
      setModalError(
        'Each pack size row must have a pack label (e.g. 250 g) and a positive selling price.',
      );
      return;
    }

    const ingredients = inlineEditForm.ingredientsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (ingredients.length === 0) {
      setModalError('Provide at least one ingredient.');
      return;
    }

    const tags = inlineEditForm.tagsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const resolvedEditGallery = normalizeGallerySelection(
      inlineEditForm.image.trim() || getCategoryDefaultImage(inlineEditForm.categorySlug),
      inlineEditForm.gallery,
      getCategoryDefaultImage(inlineEditForm.categorySlug),
    );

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
      image: resolvedEditGallery[0],
      gallery: resolvedEditGallery,
      featured: inlineEditForm.featured,
      bestSeller: inlineEditForm.bestSeller,
      stockStatus: inlineEditForm.stockStatus,
      variants: parsed,
    });
    setIsSaving(false);

    if (!res.ok) {
      setModalError(res.error ?? 'Failed saving product details.');
      return;
    }
    setEditingProductId(null);
    setInlineEditForm(null);
    setModalError(null);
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

  const handleToggleOutOfStock = async (product: Product) => {
    const nextOutOfStock = product.stockStatus !== 'out_of_stock';
    const nextStatus: StockStatus = nextOutOfStock ? 'out_of_stock' : 'sample_in_stock';
    setTogglingStockId(product.id);
    const res = await updateProduct(product.id, { stockStatus: nextStatus });
    setTogglingStockId(null);

    if (!res.ok) {
      setStatusMessage({
        tone: 'error',
        text: res.error ?? `Failed updating stock status for "${product.name}".`,
      });
    }
  };

  return (
    <div className={`container ${styles.page}`}>
      {/* =====================================================
          MINIMAL STUDIO HEADER
         ===================================================== */}
      <header className={styles.topHeader}>
        <div className={styles.titleGroup}>
          <div className={styles.titleRow}>
            <h1 className={styles.pageTitle}>Store Admin</h1>
            <span className={styles.liveStatus}>
              <span
                className={`${styles.liveDot} ${
                  dataSource === 'mongodb' ? styles.liveDotConnected : ''
                }`}
                aria-hidden="true"
              />
              {dataSource === 'mongodb' ? 'Database Connected' : 'Local Sync'}
            </span>
          </div>
          <p className={styles.subtitle}>
            Signed in as {user?.fullName ?? 'Superadmin'} • Manage catalog, orders, and storefront
          </p>
        </div>

        <div className={styles.headerActions}>
          {customProductCount > 0 && (
            <button
              type="button"
              className={styles.ghostBtn}
              onClick={() => {
                resetCustomCatalogue();
                setStatusMessage({
                  tone: 'info',
                  text: 'Reset browser-local product & category additions back to baseline.',
                });
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset Local Edits
            </button>
          )}

          <button
            type="button"
            className={`${styles.soundToggleBtn} ${soundEnabled ? styles.soundToggleBtnActive : ''}`}
            aria-pressed={soundEnabled}
            onClick={handleToggleSound}
            title={soundEnabled ? 'Mute order sound alerts' : 'Unmute order sound alerts'}
          >
            {soundEnabled ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
            {soundEnabled ? 'Sound On' : 'Sound Off'}
          </button>

          <Link to="/" className={styles.ghostBtn}>
            <ExternalLink size={14} aria-hidden="true" />
            View Live Storefront
          </Link>

          <Button
            size="sm"
            onClick={() => {
              setMainTab('products');
              setProductsSubTab('add');
            }}
          >
            <Plus size={15} aria-hidden="true" /> Add Product
          </Button>

          <button type="button" className={styles.signOutBtn} onClick={handleSignOut}>
            <LogOut size={14} aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </header>

      {/* =====================================================
          CLEAN WORKSPACE NAVIGATION & FORMAT GUIDE
         ===================================================== */}
      <nav className={styles.tabsNav} role="tablist" aria-label="Admin sections">
        <button
          type="button"
          role="tab"
          aria-selected={mainTab === 'overview'}
          className={`${styles.tabItem} ${mainTab === 'overview' ? styles.tabItemActive : ''}`}
          onClick={() => setMainTab('overview')}
        >
          <LayoutDashboard size={15} aria-hidden="true" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mainTab === 'products'}
          className={`${styles.tabItem} ${mainTab === 'products' ? styles.tabItemActive : ''}`}
          onClick={() => setMainTab('products')}
        >
          <Package size={15} aria-hidden="true" />
          <span>Products</span>
          <span className={styles.tabBadge}>{products.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mainTab === 'orders'}
          className={`${styles.tabItem} ${mainTab === 'orders' ? styles.tabItemActive : ''}`}
          onClick={() => setMainTab('orders')}
        >
          <ShoppingBag size={15} aria-hidden="true" />
          <span>Orders</span>
          {adminOrders.length > 0 && (
            <span className={styles.tabBadge}>{adminOrders.length}</span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mainTab === 'notifications'}
          className={`${styles.tabItem} ${mainTab === 'notifications' ? styles.tabItemActive : ''}`}
          onClick={() => setMainTab('notifications')}
        >
          <Bell size={15} aria-hidden="true" />
          <span>Notifications</span>
          {unreadNotificationOrders.length > 0 && (
            <span className={styles.unreadBadge}>{unreadNotificationOrders.length}</span>
          )}
        </button>

        {isAdmin && (
          <button
            type="button"
            role="tab"
            aria-selected={mainTab === 'settings'}
            className={`${styles.tabItem} ${mainTab === 'settings' ? styles.tabItemActive : ''}`}
            onClick={() => setMainTab('settings')}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>Website &amp; Team</span>
          </button>
        )}
      </nav>

      {liveOrderAlert && (
        <section
          className={styles.liveOrderAlert}
          role="status"
          aria-live="polite"
          aria-label="New order received alert"
        >
          <div className={styles.liveOrderAlertTop}>
            <div className={styles.notificationTitleGroup}>
              <span className={styles.liveOrderAlertBadge}>
                <Bell size={12} aria-hidden="true" />
                Order Received
              </span>
              <strong className="tabular-nums">{liveOrderAlert.referenceId}</strong>
              <span className={styles.mutedText}>
                {formatINR(liveOrderAlert.totalEstimate)} •{' '}
                {liveOrderAlert.paymentMethod === 'enquiry' ? 'Enquiry' : 'Cash on Delivery'}
              </span>
            </div>

            <div className={styles.toolbarGroup}>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => {
                  setMainTab('notifications');
                  setLiveOrderAlert(null);
                }}
              >
                Open Notifications
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => markOrderSeen(liveOrderAlert.referenceId)}
              >
                <X size={13} aria-hidden="true" />
                Dismiss
              </button>
            </div>
          </div>

          <div className={styles.notificationDetailsGrid}>
            <div className={styles.notificationFieldBox}>
              <span className={styles.notificationFieldLabel}>Customer</span>
              <span className={styles.notificationFieldValue}>
                {liveOrderAlert.customer.fullName}
              </span>
              <span className={styles.mutedText}>{liveOrderAlert.customer.email}</span>
            </div>

            <div className={styles.notificationFieldBox}>
              <span className={styles.notificationFieldLabel}>
                <Phone size={11} aria-hidden="true" /> Phone Number
              </span>
              <span className={styles.notificationFieldValue}>
                {liveOrderAlert.customer.phone || 'Not provided'}
              </span>
            </div>

            <div className={styles.notificationFieldBox}>
              <span className={styles.notificationFieldLabel}>
                <MapPin size={11} aria-hidden="true" /> Delivery Address
              </span>
              <span className={styles.notificationFieldValue}>
                {liveOrderAlert.customer.address}, {liveOrderAlert.customer.city},{' '}
                {liveOrderAlert.customer.state} - {liveOrderAlert.customer.postalCode}
              </span>
            </div>
          </div>
        </section>
      )}

      {statusMessage && (
        <InlineMessage
          tone={statusMessage.tone}
          title={
            statusMessage.tone === 'error'
              ? 'Please check inputs'
              : statusMessage.tone === 'success'
                ? 'Saved'
                : 'Notice'
          }
        >
          {statusMessage.text}
        </InlineMessage>
      )}

      {/* =====================================================
          TAB 1: OVERVIEW
         ===================================================== */}
      {mainTab === 'overview' && (
        <>
          <section className={styles.metricsGrid} aria-label="Store metrics">
            <button
              type="button"
              className={styles.metricCard}
              onClick={() => setMainTab('products')}
            >
              <div className={styles.metricTop}>
                <span className={styles.metricLabel}>Products</span>
                <span className={`${styles.metricIcon} ${styles.metricIconPrimary}`}>
                  <Package size={15} aria-hidden="true" />
                </span>
              </div>
              <div className={styles.metricValue}>{products.length}</div>
              <span className={styles.metricHint}>
                {totalVariantsCount} pack sizes • {categories.length} categories
              </span>
            </button>

            <button
              type="button"
              className={styles.metricCard}
              onClick={() => setMainTab('orders')}
            >
              <div className={styles.metricTop}>
                <span className={styles.metricLabel}>Order Value</span>
                <span className={`${styles.metricIcon} ${styles.metricIconGreen}`}>
                  <ShoppingBag size={15} aria-hidden="true" />
                </span>
              </div>
              <div className={`${styles.metricValue} tabular-nums`}>
                {formatINR(orderMetrics.totalRevenue)}
              </div>
              <span className={styles.metricHint}>{adminOrders.length} total orders</span>
            </button>

            <button
              type="button"
              className={styles.metricCard}
              onClick={() => setMainTab('orders')}
            >
              <div className={styles.metricTop}>
                <span className={styles.metricLabel}>Pending Orders</span>
                <span className={`${styles.metricIcon} ${styles.metricIconGold}`}>
                  <Bell size={15} aria-hidden="true" />
                </span>
              </div>
              <div className={styles.metricValue}>{orderMetrics.activeOrders}</div>
              <span className={styles.metricHint}>
                {orderMetrics.activeOrders === 0
                  ? 'All orders caught up'
                  : 'Awaiting dispatch or confirmation'}
              </span>
            </button>

            <button
              type="button"
              className={styles.metricCard}
              onClick={() => setMainTab('orders')}
            >
              <div className={styles.metricTop}>
                <span className={styles.metricLabel}>Customer Enquiries</span>
                <span className={`${styles.metricIcon} ${styles.metricIconInfo}`}>
                  <Phone size={15} aria-hidden="true" />
                </span>
              </div>
              <div className={styles.metricValue}>{adminEnquiries.length}</div>
              <span className={styles.metricHint}>Contact page submissions</span>
            </button>
          </section>

          <div className={styles.splitGrid}>
            <section className={styles.card} aria-label="Recent orders">
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>Recent Orders</h2>
                  <p className={styles.cardSubtitle}>Latest Cash on Delivery &amp; Enquiry orders</p>
                </div>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => setMainTab('orders')}
                >
                  View All <ArrowRight size={13} aria-hidden="true" />
                </button>
              </div>

              {adminOrders.length === 0 ? (
                <div className={styles.overviewEmptyStack}>
                  <div className={styles.emptyOrdersBox}>
                    <span className={styles.emptyOrdersIcon}>
                      <ShoppingBag size={18} aria-hidden="true" />
                    </span>
                    <div>
                      <p className={styles.emptyOrdersTitle}>No customer orders yet</p>
                      <p className={styles.emptyOrdersDesc}>
                        Orders placed via Checkout appear here automatically with phone and address.
                      </p>
                    </div>
                  </div>

                  <div className={styles.catSummaryBlock}>
                    <span className={styles.catSummaryTitle}>Catalog by Category</span>
                    <div className={styles.catSummaryList}>
                      {categories.map((cat) => {
                        const catCount = products.filter(
                          (p) => p.categorySlug === cat.slug,
                        ).length;
                        return (
                          <button
                            key={cat.slug}
                            type="button"
                            className={styles.catSummaryRow}
                            onClick={() => {
                              setMainTab('products');
                              setProductsSubTab('catalog');
                              setCatalogCatFilter(cat.slug);
                            }}
                          >
                            <span className={styles.catSummaryName}>{cat.name}</span>
                            <span className={styles.catSummaryRight}>
                              <span className="tabular-nums">{catCount} items</span>
                              <ArrowRight size={13} aria-hidden="true" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer &amp; Phone</th>
                        <th>Delivery Address</th>
                        <th>Total</th>
                        <th>Expected Delivery</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminOrders.slice(0, 5).map((order) => (
                        <tr key={order.referenceId}>
                          <td>
                            <strong className="tabular-nums">{order.referenceId}</strong>
                            <div className={styles.mutedText}>
                              {order.paymentMethod === 'enquiry' ? 'Enquiry' : 'COD'} •{' '}
                              {formatDateTimeIST(order.createdAt)}
                            </div>
                          </td>
                          <td>
                            <div>{order.customer.fullName}</div>
                            <div className={styles.mutedText}>
                              {order.customer.phone || 'No phone'}
                            </div>
                          </td>
                          <td>
                            <div className={styles.mutedText}>
                              {order.customer.address}, {order.customer.city} -{' '}
                              {order.customer.postalCode}
                            </div>
                          </td>
                          <td className="tabular-nums">
                            <strong>{formatINR(order.totalEstimate)}</strong>
                          </td>
                          <td>
                            {renderExpectedDeliveryControl(
                              order,
                              `Quick expected delivery date for ${order.referenceId}`,
                            )}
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

            <section className={styles.card} aria-label="Quick actions">
              <div>
                <h2 className={styles.cardTitle}>Manage Store</h2>
                <p className={styles.cardSubtitle}>Open a workspace section in one tap</p>
              </div>

              <div className={styles.quickLinksList}>
                <button
                  type="button"
                  className={styles.quickLinkBtn}
                  onClick={() => {
                    setMainTab('products');
                    setProductsSubTab('catalog');
                  }}
                >
                  <div className={styles.quickLinkLeft}>
                    <span className={styles.quickLinkIcon}>
                      <Edit3 size={15} aria-hidden="true" />
                    </span>
                    <div>
                      <span className={styles.quickLinkTitle}>Edit Products &amp; Prices</span>
                      <span className={styles.quickLinkDesc}>
                        Update pack sizes, ₹ prices, MRP &amp; photos
                      </span>
                    </div>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className={styles.quickLinkBtn}
                  onClick={() => {
                    setMainTab('products');
                    setProductsSubTab('add');
                  }}
                >
                  <div className={styles.quickLinkLeft}>
                    <span className={styles.quickLinkIcon}>
                      <Plus size={15} aria-hidden="true" />
                    </span>
                    <div>
                      <span className={styles.quickLinkTitle}>Add New Products</span>
                      <span className={styles.quickLinkDesc}>
                        Add single items, custom categories, or CSV sheets
                      </span>
                    </div>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    className={styles.quickLinkBtn}
                    onClick={() => {
                      setMainTab('settings');
                      setSettingsSubTab('general');
                    }}
                  >
                    <div className={styles.quickLinkLeft}>
                      <span className={styles.quickLinkIcon}>
                        <SlidersHorizontal size={15} aria-hidden="true" />
                      </span>
                      <div>
                        <span className={styles.quickLinkTitle}>Storefront &amp; Banners</span>
                        <span className={styles.quickLinkDesc}>
                          Edit hero slides, categories, shipping &amp; phone
                        </span>
                      </div>
                    </div>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    className={styles.quickLinkBtn}
                    onClick={() => {
                      setMainTab('settings');
                      setSettingsSubTab('team');
                    }}
                  >
                    <div className={styles.quickLinkLeft}>
                      <span className={styles.quickLinkIcon}>
                        <UserPlus size={15} aria-hidden="true" />
                      </span>
                      <div>
                        <span className={styles.quickLinkTitle}>Team &amp; Admins</span>
                        <span className={styles.quickLinkDesc}>
                          Create staff or co-admin logins and roles
                        </span>
                      </div>
                    </div>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {/* =====================================================
          TAB 2: PRODUCTS (CATALOG / ADD / CSV OR EDIT PAGE)
         ===================================================== */}
      {mainTab === 'products' && (
        <section className={styles.card} aria-label="Products management">
          {editingProduct && inlineEditForm ? (() => {
            const previewVariants = toProductVariants(inlineEditForm.variants);
            const safePreviewIdx = Math.min(
              previewVariantIdx,
              Math.max(0, previewVariants.length - 1),
            );
            const activePreviewVariant = previewVariants[safePreviewIdx] ?? previewVariants[0];
            const previewPrice = activePreviewVariant?.price ?? 0;
            const previewMrp = activePreviewVariant?.mrp;
            const previewDiscount =
              previewMrp && previewMrp > previewPrice && previewPrice > 0
                ? Math.round(((previewMrp - previewPrice) / previewMrp) * 100)
                : 0;
            const previewCategoryName =
              categories.find((c) => c.slug === inlineEditForm.categorySlug)?.name ??
              editingProduct.category;

            const closeEditor = () => {
              setEditingProductId(null);
              setInlineEditForm(null);
              setModalError(null);
            };

            return (
              <div
                className={styles.editPage}
                role="region"
                aria-label={`Edit Product ${editingProduct.name}`}
              >
                <div className={styles.editTopBar}>
                  <div className={styles.editTopLeft}>
                    <button type="button" className={styles.backBtn} onClick={closeEditor}>
                      <ArrowLeft size={14} aria-hidden="true" />
                      Back to Catalog
                    </button>
                    <h2 className={styles.editPageTitle}>
                      Edit {inlineEditForm.name || editingProduct.name}
                    </h2>
                    <span className={styles.modalSkuChip}>SKU {editingProduct.id}</span>
                  </div>

                  <div className={styles.toolbarGroup}>
                    <Button type="button" variant="secondary" size="sm" onClick={closeEditor}>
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

                {modalError && (
                  <div className={styles.modalErrorBanner} role="alert">
                    <AlertTriangle size={16} aria-hidden="true" />
                    <span>{modalError}</span>
                  </div>
                )}

                <div className={styles.editWorkspaceGrid}>
                  {/* LEFT COLUMN: Title, Description, Pack Sizes & Details */}
                  <div className={styles.editMainCol}>
                    <div className={styles.editSectionCard}>
                      <h3 className={styles.editCardTitle}>Title &amp; Description</h3>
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

                    <div className={styles.editSectionCard}>
                      <div className={styles.sectionHeadingRow}>
                        <div>
                          <h3 className={styles.editCardTitle}>Pack Sizes &amp; Prices</h3>
                          <p className={styles.editCardHint}>
                            First row sets the main card price. Shoppers see these exact pack
                            prices live.
                          </p>
                        </div>
                        <button
                          type="button"
                          className={styles.iconBtn}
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
                        showDiscountPreview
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
                                  variants: prev.variants.filter(
                                    (item) => item.id !== variantId,
                                  ),
                                }
                              : prev,
                          )
                        }
                      />
                    </div>

                    <div className={styles.editSectionCard}>
                      <div>
                        <h3 className={styles.editCardTitle}>Product Images &amp; Gallery</h3>
                        <p className={styles.editCardHint}>
                          Upload multiple photos or browse store presets. First image is used as the product cover.
                        </p>
                      </div>
                      <ProductImageField
                        selectId={`edit-img-${editingProduct.id}`}
                        value={inlineEditForm.image}
                        gallery={inlineEditForm.gallery}
                        fallbackImage={getCategoryDefaultImage(inlineEditForm.categorySlug)}
                        customAriaLabel={`Custom image URL for ${editingProduct.name}`}
                        onChangeGallery={(nextImage, nextGallery) =>
                          setInlineEditForm((prev) =>
                            prev ? { ...prev, image: nextImage, gallery: nextGallery } : prev,
                          )
                        }
                        onError={(msg) => setModalError(msg)}
                      />
                    </div>

                    <div className={styles.editSectionCard}>
                      <h3 className={styles.editCardTitle}>Ingredients, Storage &amp; Tags</h3>
                      <div className={styles.fieldGroup}>
                        <label
                          className={styles.fieldLabel}
                          htmlFor={`edit-ing-${editingProduct.id}`}
                        >
                          Ingredients (comma-separated)
                        </label>
                        <textarea
                          id={`edit-ing-${editingProduct.id}`}
                          className={styles.textarea}
                          rows={2}
                          value={inlineEditForm.ingredientsText}
                          onChange={(e) =>
                            setInlineEditForm((prev) =>
                              prev ? { ...prev, ingredientsText: e.target.value } : prev,
                            )
                          }
                        />
                      </div>

                      <div className={styles.twoCol}>
                        <div className={styles.fieldGroup}>
                          <label
                            className={styles.fieldLabel}
                            htmlFor={`edit-stor-${editingProduct.id}`}
                          >
                            Storage Notes
                          </label>
                          <textarea
                            id={`edit-stor-${editingProduct.id}`}
                            className={styles.textarea}
                            rows={2}
                            value={inlineEditForm.storage}
                            onChange={(e) =>
                              setInlineEditForm((prev) =>
                                prev ? { ...prev, storage: e.target.value } : prev,
                              )
                            }
                          />
                        </div>

                        <div className={styles.fieldGroup}>
                          <label
                            className={styles.fieldLabel}
                            htmlFor={`edit-tags-${editingProduct.id}`}
                          >
                            Search Tags (comma-separated)
                          </label>
                          <textarea
                            id={`edit-tags-${editingProduct.id}`}
                            className={styles.textarea}
                            rows={2}
                            value={inlineEditForm.tagsText}
                            onChange={(e) =>
                              setInlineEditForm((prev) =>
                                prev ? { ...prev, tagsText: e.target.value } : prev,
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Live Customer Preview, Category & Status */}
                  <div className={styles.editSideCol}>
                    <div className={styles.editSectionCard}>
                      <h3 className={styles.editCardTitle}>Live Storefront Preview</h3>
                      <div className={styles.livePreviewCard}>
                        <div className={styles.livePreviewMedia}>
                          <img
                            src={
                              inlineEditForm.image ||
                              getCategoryDefaultImage(inlineEditForm.categorySlug)
                            }
                            alt=""
                            className={styles.livePreviewImg}
                          />
                          <div className={styles.livePreviewBadges}>
                            {previewDiscount > 0 && (
                              <span className={styles.pillGreen}>{previewDiscount}% OFF</span>
                            )}
                            {inlineEditForm.bestSeller && (
                              <span className={styles.pillGold}>Best Seller</span>
                            )}
                            {inlineEditForm.gallery.length > 1 && (
                              <span className={styles.pillGreen}>
                                {inlineEditForm.gallery.length} Photos
                              </span>
                            )}
                            {inlineEditForm.stockStatus === 'out_of_stock' && (
                              <span className={styles.pillRed}>Out of Stock</span>
                            )}
                            {inlineEditForm.stockStatus === 'sample_limited' && (
                              <span className={styles.pillRed}>Small Batch</span>
                            )}
                          </div>
                        </div>
                        <div className={styles.livePreviewBody}>
                          <span className={styles.livePreviewCat}>{previewCategoryName}</span>
                          <p className={styles.livePreviewName}>
                            {inlineEditForm.name || 'Untitled Product'}
                          </p>
                          {previewVariants.length > 0 && (
                            <div className={styles.livePreviewPacks}>
                              {previewVariants.map((pv, idx) => (
                                <button
                                  key={`${pv.label}-${idx}`}
                                  type="button"
                                  className={`${styles.livePreviewPackChip} ${
                                    idx === safePreviewIdx ? styles.livePreviewPackChipActive : ''
                                  }`}
                                  onClick={() => setPreviewVariantIdx(idx)}
                                >
                                  {pv.label}
                                </button>
                              ))}
                            </div>
                          )}
                          <div className={styles.livePreviewPriceRow}>
                            <span className={`${styles.livePreviewPrice} tabular-nums`}>
                              {previewPrice > 0 ? formatINR(previewPrice) : '₹—'}
                            </span>
                            {previewMrp && previewMrp > previewPrice && (
                              <span className={`${styles.livePreviewMrp} tabular-nums`}>
                                {formatINR(previewMrp)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className={styles.editSectionCard}>
                      <h3 className={styles.editCardTitle}>Status &amp; Category</h3>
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
                          <option value="out_of_stock">Out of Stock</option>
                        </select>
                      </div>

                      <div className={styles.fieldGroup}>
                        <label
                          className={styles.fieldLabel}
                          htmlFor={`edit-cat-${editingProduct.id}`}
                        >
                          Category *
                        </label>
                        <CategorySelectField
                          selectId={`edit-cat-${editingProduct.id}`}
                          value={inlineEditForm.categorySlug}
                          categories={categories}
                          onSelectCategory={(slug) =>
                            setInlineEditForm((prev) =>
                              prev ? { ...prev, categorySlug: slug } : prev,
                            )
                          }
                          onCreateCategory={async (catName) => {
                            const res = await createCategory(catName);
                            if (res.ok && res.category) {
                              showToast(`Created category "${res.category.name}"`);
                            }
                            return res;
                          }}
                          onError={(msg) => setModalError(msg)}
                        />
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

                      <div className={styles.switchRowList}>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={inlineEditForm.featured}
                          className={styles.switchRowBtn}
                          onClick={() =>
                            setInlineEditForm((prev) =>
                              prev ? { ...prev, featured: !prev.featured } : prev,
                            )
                          }
                        >
                          <span>Featured Product</span>
                          <span
                            className={`${styles.switchTrack} ${
                              inlineEditForm.featured ? styles.switchTrackOn : ''
                            }`}
                            aria-hidden="true"
                          >
                            <span className={styles.switchThumb} />
                          </span>
                        </button>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={inlineEditForm.bestSeller}
                          className={styles.switchRowBtn}
                          onClick={() =>
                            setInlineEditForm((prev) =>
                              prev ? { ...prev, bestSeller: !prev.bestSeller } : prev,
                            )
                          }
                        >
                          <span>Best Seller</span>
                          <span
                            className={`${styles.switchTrack} ${
                              inlineEditForm.bestSeller ? styles.switchTrackOn : ''
                            }`}
                            aria-hidden="true"
                          >
                            <span className={styles.switchThumb} />
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })() : (
            <>
              <div className={styles.toolbar}>
            <div className={styles.subNav} role="tablist" aria-label="Product tools">
              <button
                type="button"
                role="tab"
                aria-selected={productsSubTab === 'catalog'}
                className={`${styles.subNavBtn} ${
                  productsSubTab === 'catalog' ? styles.subNavBtnActive : ''
                }`}
                onClick={() => setProductsSubTab('catalog')}
              >
                Catalog ({products.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={productsSubTab === 'add'}
                className={`${styles.subNavBtn} ${
                  productsSubTab === 'add' ? styles.subNavBtnActive : ''
                }`}
                onClick={() => setProductsSubTab('add')}
              >
                Add Products
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={productsSubTab === 'categories'}
                className={`${styles.subNavBtn} ${
                  productsSubTab === 'categories' ? styles.subNavBtnActive : ''
                }`}
                onClick={() => setProductsSubTab('categories')}
              >
                Categories ({categories.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={productsSubTab === 'csv'}
                className={`${styles.subNavBtn} ${
                  productsSubTab === 'csv' ? styles.subNavBtnActive : ''
                }`}
                onClick={() => setProductsSubTab('csv')}
              >
                CSV Import
              </button>
            </div>

            {productsSubTab === 'catalog' && (
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => setShowBulkVariantTool((prev) => !prev)}
              >
                <Layers size={14} aria-hidden="true" />
                {showBulkVariantTool ? 'Close Bulk Tool' : 'Bulk Pack / Price Tool'}
              </button>
            )}
          </div>

          {/* ---------- CATALOG LIST ---------- */}
          {productsSubTab === 'catalog' && (
            <>
              {showBulkVariantTool && (
                <div className={styles.bulkPanel}>
                  <div className={styles.sectionHeadingRow}>
                    <span className={styles.sectionHeading}>
                      Bulk Apply Pack Sizes &amp; Prices ({selectedProductIds.length} selected)
                    </span>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() =>
                        setBulkVariantRows((prev) => [...prev, createEmptyVariant('2 kg', '', '')])
                      }
                    >
                      <Plus size={13} aria-hidden="true" /> Add Pack Row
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

                  <div className={styles.footerBar}>
                    <div className={styles.toolbarGroup}>
                      <label className={styles.fieldLabel} htmlFor="bulk-variant-mode">
                        Mode:
                      </label>
                      <select
                        id="bulk-variant-mode"
                        className={styles.select}
                        style={{ width: 'auto' }}
                        value={bulkVariantMode}
                        onChange={(e) => setBulkVariantMode(e.target.value as 'append' | 'replace')}
                      >
                        <option value="append">Append / Update matching packs</option>
                        <option value="replace">Replace all packs</option>
                      </select>
                    </div>

                    <Button
                      size="sm"
                      onClick={handleApplyBulkVariants}
                      disabled={isSaving || selectedProductIds.length === 0}
                    >
                      <CheckSquare size={14} aria-hidden="true" />
                      Apply Variants to {selectedProductIds.length} Selected
                    </Button>
                  </div>
                </div>
              )}

              <div className={styles.filterBar}>
                <div className={styles.searchWrap}>
                  <Search size={15} className={styles.searchIcon} aria-hidden="true" />
                  <input
                    className={`${styles.input} ${styles.searchInput}`}
                    placeholder="Search products by name or SKU..."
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
                    className={styles.iconBtn}
                    onClick={handleSelectAllFiltered}
                  >
                    {filteredCatalog.length > 0 &&
                    filteredCatalog.every((p) => selectedProductIds.includes(p.id))
                      ? 'Unselect All'
                      : `Select All (${filteredCatalog.length})`}
                  </button>
                ) : (
                  <div className={styles.toolbarGroup}>
                    <span className={styles.mutedText}>{filteredCatalog.length} products</span>
                    {catalogCatFilter !== 'all' && categories.length > 1 && (
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => {
                          const targetCat = categories.find((c) => c.slug === catalogCatFilter);
                          if (!targetCat) return;
                          const countInCat = products.filter(
                            (p) => p.categorySlug === targetCat.slug,
                          ).length;
                          if (countInCat > 0) {
                            setProductsSubTab('categories');
                            setConfirmDeleteCatSlug(targetCat.slug);
                            return;
                          }
                          void (async () => {
                            const res = await deleteCategory(targetCat.slug);
                            if (res.ok) {
                              setCatalogCatFilter('all');
                              showToast(`Deleted category "${targetCat.name}"`);
                              setStatusMessage({
                                tone: 'info',
                                text: `Deleted category "${targetCat.name}".`,
                              });
                            } else {
                              setStatusMessage({
                                tone: 'error',
                                text: res.error ?? 'Failed to delete category.',
                              });
                            }
                          })();
                        }}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        Delete Category
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className={styles.productList}>
                {filteredCatalog.map((product) => {
                  const checked = selectedProductIds.includes(product.id);
                  const productVariants = product.variants ?? [
                    { label: product.packSize, price: product.price, mrp: product.mrp },
                  ];

                  return (
                    <div key={product.id} className={styles.productItem}>
                      {showBulkVariantTool ? (
                        <label className={styles.productLeft}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectProduct(product.id)}
                            aria-label={`Select ${product.name}`}
                          />
                          <img src={product.image} alt="" className={styles.thumb} />
                          <div className={styles.productMeta}>
                            <div className={styles.productTitleLine}>
                              <span className={styles.productName}>{product.name}</span>
                              <span className={styles.mutedText}>• {product.category}</span>
                              {product.featured && <span className={styles.pillGold}>Featured</span>}
                              {product.bestSeller && (
                                <span className={styles.pillGreen}>Best Seller</span>
                              )}
                              {product.stockStatus === 'out_of_stock' && (
                                <span className={styles.pillRed}>Out of Stock</span>
                              )}
                            </div>
                            <div className={styles.priceLine}>
                              {productVariants.map((v, i) => (
                                <span key={v.label}>
                                  {v.label} {formatINR(v.price)}
                                  {i < productVariants.length - 1 ? ' · ' : ''}
                                </span>
                              ))}
                            </div>
                          </div>
                        </label>
                      ) : (
                        <div className={styles.productLeft}>
                          <img src={product.image} alt="" className={styles.thumb} />
                          <div className={styles.productMeta}>
                            <div className={styles.productTitleLine}>
                              <span className={styles.productName}>{product.name}</span>
                              <span className={styles.mutedText}>• {product.category}</span>
                              {product.featured && <span className={styles.pillGold}>Featured</span>}
                              {product.bestSeller && (
                                <span className={styles.pillGreen}>Best Seller</span>
                              )}
                              {product.stockStatus === 'sample_limited' && (
                                <span className={styles.pillRed}>Limited</span>
                              )}
                              {product.stockStatus === 'out_of_stock' && (
                                <span className={styles.pillRed}>Out of Stock</span>
                              )}
                            </div>
                            <div className={styles.priceLine}>
                              {productVariants.map((v, i) => (
                                <span key={v.label}>
                                  {v.label} <strong>{formatINR(v.price)}</strong>
                                  {i < productVariants.length - 1 ? ' · ' : ''}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      <div className={styles.toolbarGroup}>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={product.stockStatus === 'out_of_stock'}
                          aria-label={`Out of stock toggle for ${product.name}`}
                          disabled={togglingStockId === product.id}
                          className={`${styles.stockToggleBtn} ${
                            product.stockStatus === 'out_of_stock'
                              ? styles.stockToggleBtnActive
                              : ''
                          }`}
                          onClick={() => void handleToggleOutOfStock(product)}
                        >
                          <span>Out of Stock</span>
                          <span
                            className={`${styles.stockToggleTrack} ${
                              product.stockStatus === 'out_of_stock'
                                ? styles.stockToggleTrackActive
                                : ''
                            }`}
                            aria-hidden="true"
                          >
                            <span className={styles.stockToggleThumb} />
                          </span>
                          <span className={styles.stockToggleState}>
                            {product.stockStatus === 'out_of_stock' ? 'ON' : 'OFF'}
                          </span>
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          aria-label={`Edit ${product.name}`}
                          onClick={() => startInlineProductEdit(product)}
                        >
                          <Edit3 size={13} aria-hidden="true" />
                          Edit
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            className={styles.dangerBtn}
                            onClick={() => handleDeleteProduct(product)}
                            aria-label={`Delete ${product.name}`}
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ---------- ADD PRODUCTS ---------- */}
          {productsSubTab === 'add' && (
            <>
              <div className={styles.toolbar}>
                <div>
                  <h2 className={styles.cardTitle}>Add New Products</h2>
                  <p className={styles.cardSubtitle}>
                    Fill details below or load sample products to preview multi-pack pricing.
                  </p>
                </div>
                <div className={styles.toolbarGroup}>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={handleLoadSampleRows}
                  >
                    Load 2 Sample Products
                  </button>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => setDraftRows((prev) => [...prev, createEmptyDraftRow()])}
                  >
                    <Plus size={14} aria-hidden="true" /> Add Another
                  </button>
                </div>
              </div>

              {draftRows.map((row, idx) => (
                <div key={row.rowId} className={styles.sectionBlock}>
                  <div className={styles.sectionHeadingRow}>
                    <span className={styles.sectionHeading}>
                      {draftRows.length > 1 ? `New Product #${idx + 1}` : 'Product Details'}
                    </span>
                    <div className={styles.toolbarGroup}>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() =>
                          setDraftRows((prev) => [
                            ...prev,
                            {
                              ...row,
                              rowId: createUid('row'),
                              name: row.name ? `${row.name} (Copy)` : '',
                              gallery: [...row.gallery],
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
                          className={styles.dangerBtn}
                          onClick={() =>
                            setDraftRows((prev) => prev.filter((r) => r.rowId !== row.rowId))
                          }
                        >
                          <Trash2 size={13} aria-hidden="true" /> Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div className={styles.twoCol}>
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
                      <CategorySelectField
                        selectId={`cat-${row.rowId}`}
                        value={row.categorySlug}
                        categories={categories}
                        onSelectCategory={(slug) =>
                          updateDraftField(row.rowId, 'categorySlug', slug)
                        }
                        onCreateCategory={async (catName) => {
                          const res = await createCategory(catName);
                          if (res.ok && res.category) {
                            showToast(`Created category "${res.category.name}"`);
                          }
                          return res;
                        }}
                        onError={(msg) => setStatusMessage({ tone: 'error', text: msg })}
                      />
                    </div>
                  </div>

                  <div className={styles.twoCol}>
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
                  </div>

                  <div className={styles.fieldGroup}>
                    <span className={styles.fieldLabel}>Product Image</span>
                    <ProductImageField
                      selectId={`img-${row.rowId}`}
                      value={row.image}
                      gallery={row.gallery}
                      fallbackImage={getCategoryDefaultImage(row.categorySlug)}
                      customAriaLabel={`Row ${idx + 1} custom image URL`}
                      allowEmpty
                      onChangeGallery={(nextImage, nextGallery) =>
                        updateDraftGallery(row.rowId, nextImage, nextGallery)
                      }
                      onError={(msg) => setStatusMessage({ tone: 'error', text: msg })}
                    />
                  </div>

                  <div className={styles.sectionHeadingRow}>
                    <span className={styles.fieldLabel}>Pack Sizes &amp; Prices *</span>
                    <div className={styles.toolbarGroup}>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() =>
                          applyPackPresetToDraftRow(row.rowId, ['250 g', '500 g', '1 kg'])
                        }
                      >
                        250g / 500g / 1kg
                      </button>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() =>
                          applyPackPresetToDraftRow(row.rowId, [
                            '250 g',
                            '500 g',
                          ])
                        }
                      >
                        250g / 500g
                      </button>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => addVariantToDraftRow(row.rowId)}
                      >
                        <Plus size={13} aria-hidden="true" /> Add Pack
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
              ))}

              <div className={styles.footerBar}>
                <span className={styles.mutedText}>
                  {validatedDrafts.readyInputs.length} product(s) ready to publish
                </span>
                <Button onClick={handlePublishDraftRows} disabled={isSaving}>
                  <Save size={15} aria-hidden="true" />
                  {isSaving
                    ? 'Publishing...'
                    : `Publish ${validatedDrafts.readyInputs.length} Product(s) to Store`}
                </Button>
              </div>
            </>
          )}

          {/* ---------- MANAGE CATEGORIES ---------- */}
          {productsSubTab === 'categories' && (
            <div className={styles.sectionBlock}>
              <div className={styles.toolbar}>
                <div>
                  <h2 className={styles.cardTitle}>Store Categories</h2>
                  <p className={styles.cardSubtitle}>
                    Add new categories or remove unused ones anytime.
                  </p>
                </div>
              </div>

              <div className={styles.categoryCreateBar}>
                <input
                  className={styles.input}
                  aria-label="Create new category name"
                  placeholder="Enter new category name (e.g. Dry Fruits, Organic Millets)"
                  value={quickCatName}
                  onChange={(e) => setQuickCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void (async () => {
                        const res = await createCategory(quickCatName);
                        if (res.ok && res.category) {
                          setQuickCatName('');
                          showToast(`Added category "${res.category.name}"`);
                          setStatusMessage({
                            tone: 'success',
                            text: `Added category "${res.category.name}".`,
                          });
                        } else {
                          setStatusMessage({
                            tone: 'error',
                            text: res.error ?? 'Unable to create category.',
                          });
                        }
                      })();
                    }
                  }}
                />
                <Button
                  size="sm"
                  onClick={() =>
                    void (async () => {
                      const res = await createCategory(quickCatName);
                      if (res.ok && res.category) {
                        setQuickCatName('');
                        showToast(`Added category "${res.category.name}"`);
                        setStatusMessage({
                          tone: 'success',
                          text: `Added category "${res.category.name}".`,
                        });
                      } else {
                        setStatusMessage({
                          tone: 'error',
                          text: res.error ?? 'Unable to create category.',
                        });
                      }
                    })()
                  }
                >
                  <Plus size={14} aria-hidden="true" />
                  Add Category
                </Button>
              </div>

              <div className={styles.productList}>
                {categories.map((cat) => {
                  const catCount = products.filter((p) => p.categorySlug === cat.slug).length;
                  const fallbackCat = categories.find((c) => c.slug !== cat.slug);
                  const isConfirming = confirmDeleteCatSlug === cat.slug;
                  return (
                    <div
                      key={cat.slug}
                      className={styles.sectionBlock}
                      style={{ padding: 'var(--space-3) var(--space-4)' }}
                    >
                      <div className={styles.toolbar}>
                        <div className={styles.productLeft}>
                          <img src={cat.image} alt="" className={styles.thumb} />
                          <div>
                            <div className={styles.productName}>{cat.name}</div>
                            <div className={styles.mutedText}>
                              {catCount} {catCount === 1 ? 'product' : 'products'} • /{cat.slug}
                            </div>
                          </div>
                        </div>

                        <div className={styles.toolbarGroup}>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() => {
                              setProductsSubTab('catalog');
                              setCatalogCatFilter(cat.slug);
                            }}
                          >
                            View Items
                          </button>
                          <button
                            type="button"
                            className={styles.dangerBtn}
                            disabled={categories.length <= 1}
                            aria-label={`Delete category ${cat.name}`}
                            title={
                              categories.length <= 1
                                ? 'At least one category must remain'
                                : `Delete ${cat.name}`
                            }
                            onClick={() => {
                              if (catCount > 0) {
                                setConfirmDeleteCatSlug(isConfirming ? null : cat.slug);
                                return;
                              }
                              void (async () => {
                                const res = await deleteCategory(cat.slug);
                                if (res.ok) {
                                  if (catalogCatFilter === cat.slug) setCatalogCatFilter('all');
                                  showToast(`Deleted category "${cat.name}"`);
                                  setStatusMessage({
                                    tone: 'info',
                                    text: `Deleted category "${cat.name}".`,
                                  });
                                } else {
                                  setStatusMessage({
                                    tone: 'error',
                                    text: res.error ?? 'Failed to delete category.',
                                  });
                                }
                              })();
                            }}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {isConfirming && fallbackCat && (
                        <div className={styles.confirmDeleteRow}>
                          <span className={styles.mutedText}>
                            Move {catCount} product{catCount === 1 ? '' : 's'} to{' '}
                            <strong>{fallbackCat.name}</strong> and delete &ldquo;{cat.name}&rdquo;?
                          </span>
                          <div className={styles.toolbarGroup}>
                            <button
                              type="button"
                              className={styles.newCategoryCreateBtn}
                              onClick={() =>
                                void (async () => {
                                  const res = await deleteCategory(cat.slug);
                                  setConfirmDeleteCatSlug(null);
                                  if (res.ok) {
                                    if (catalogCatFilter === cat.slug) setCatalogCatFilter('all');
                                    showToast(`Deleted "${cat.name}"`);
                                    setStatusMessage({
                                      tone: 'info',
                                      text: `Deleted category "${cat.name}" and moved ${catCount} product${catCount === 1 ? '' : 's'} to ${fallbackCat.name}.`,
                                    });
                                  } else {
                                    setStatusMessage({
                                      tone: 'error',
                                      text: res.error ?? 'Failed to delete category.',
                                    });
                                  }
                                })()
                              }
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              className={styles.galleryClearBtn}
                              onClick={() => setConfirmDeleteCatSlug(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------- CSV IMPORT ---------- */}
          {productsSubTab === 'csv' && (
            <>
              <div className={styles.toolbar}>
                <div>
                  <h2 className={styles.cardTitle}>CSV Bulk Import</h2>
                  <p className={styles.cardSubtitle}>
                    Use pipe syntax for pack variants:{' '}
                    <code>250 g:150:175 | 500 g:285:320</code>
                  </p>
                </div>
                <div className={styles.toolbarGroup}>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={handleDownloadSampleCsv}
                  >
                    <Download size={14} aria-hidden="true" /> Sample CSV
                  </button>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => setCsvText(generateSampleBulkCsv())}
                  >
                    Fill Example CSV
                  </button>
                  <label className={styles.fileUploadLabel}>
                    <Upload size={14} aria-hidden="true" />
                    Upload File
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
                  CSV Rows (name, categorySlug, packSize, price, mrp, variants, description,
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
                            {parsed.input ? (
                              <span className={styles.pillGreen}>Ready</span>
                            ) : (
                              <span className={styles.pillRed}>{parsed.errors.join(' ')}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className={styles.footerBar}>
                <span className={styles.mutedText}>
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
            </>
          )}
            </>
          )}
        </section>
      )}

      {/* =====================================================
          TAB 3: ORDERS & ENQUIRIES
         ===================================================== */}
      {mainTab === 'orders' && (
        <section className={styles.card} aria-label="Orders and enquiries">
          <div className={styles.toolbar}>
            <div className={styles.subNav} role="tablist" aria-label="Order views">
              <button
                type="button"
                role="tab"
                aria-selected={ordersSubTab === 'orders'}
                className={`${styles.subNavBtn} ${
                  ordersSubTab === 'orders' ? styles.subNavBtnActive : ''
                }`}
                onClick={() => setOrdersSubTab('orders')}
              >
                Customer Orders ({adminOrders.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={ordersSubTab === 'enquiries'}
                className={`${styles.subNavBtn} ${
                  ordersSubTab === 'enquiries' ? styles.subNavBtnActive : ''
                }`}
                onClick={() => setOrdersSubTab('enquiries')}
              >
                Enquiries ({adminEnquiries.length})
              </button>
            </div>

            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => void loadOrdersDesk()}
            >
              <RefreshCw size={14} aria-hidden="true" /> Refresh
            </button>
          </div>

          {ordersSubTab === 'orders' && (
            <>
              <div className={styles.toolbar}>
                <div className={styles.filterChips} role="group" aria-label="Filter orders by status">
                  {(
                    [
                      ['all', 'All'],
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

                <div className={styles.searchWrap} style={{ minWidth: '240px' }}>
                  <Search size={15} className={styles.searchIcon} aria-hidden="true" />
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
                <p className={styles.mutedText}>
                  {adminOrders.length === 0
                    ? 'No customer orders recorded yet.'
                    : 'No orders match your filter.'}
                </p>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Phone Number</th>
                        <th>Delivery Address</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Expected Delivery</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((order) => (
                        <tr key={order.referenceId}>
                          <td>
                            <strong className="tabular-nums">{order.referenceId}</strong>
                            <div className={styles.mutedText}>
                              {order.paymentMethod === 'enquiry' ? 'Enquiry' : 'COD'} •{' '}
                              {formatDateTimeIST(order.createdAt)}
                            </div>
                          </td>
                          <td>
                            <strong>{order.customer.fullName}</strong>
                            <div className={styles.mutedText}>{order.customer.email}</div>
                          </td>
                          <td>
                            <strong>{order.customer.phone || 'Not provided'}</strong>
                          </td>
                          <td>
                            <div>{order.customer.address}</div>
                            <div className={styles.mutedText}>
                              {order.customer.city}, {order.customer.state} -{' '}
                              {order.customer.postalCode}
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
                            {renderExpectedDeliveryControl(
                              order,
                              `Expected delivery date for ${order.referenceId}`,
                            )}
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
            </>
          )}

          {ordersSubTab === 'enquiries' && (
            <>
              {adminEnquiries.length === 0 ? (
                <p className={styles.mutedText}>No customer enquiries submitted yet.</p>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Reference</th>
                        <th>Customer</th>
                        <th>Message</th>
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
                            <div className={styles.mutedText}>{enq.email}</div>
                          </td>
                          <td>
                            <strong>{enq.subject}</strong>
                            <div className={styles.mutedText}>{enq.message}</div>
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
            </>
          )}

          {healthInfo && (
            <div className={styles.footerBar}>
              <span className={styles.mutedText}>
                Database: <strong>{healthInfo.database ?? 'local'}</strong>
                {healthInfo.databaseName ? ` (${healthInfo.databaseName})` : ''}
                {typeof healthInfo.latencyMs === 'number'
                  ? ` • ${healthInfo.latencyMs} ms`
                  : ''}
              </span>
            </div>
          )}
        </section>
      )}

      {/* =====================================================
          TAB 4: SEPARATE ORDER RECEIVED NOTIFICATIONS & ALERTS
         ===================================================== */}
      {mainTab === 'notifications' && (
        <section className={styles.card} aria-label="Order received notifications">
          <div className={styles.toolbar}>
            <div>
              <h2 className={styles.cardTitle}>Order Received Notifications</h2>
              <p className={styles.cardSubtitle}>
                Live sound alerts with each customer&apos;s exact phone number and delivery address
              </p>
            </div>

            <div className={styles.toolbarGroup}>
              <button
                type="button"
                className={`${styles.soundToggleBtn} ${soundEnabled ? styles.soundToggleBtnActive : ''}`}
                aria-pressed={soundEnabled}
                onClick={handleToggleSound}
              >
                {soundEnabled ? (
                  <Volume2 size={14} aria-hidden="true" />
                ) : (
                  <VolumeX size={14} aria-hidden="true" />
                )}
                {soundEnabled ? 'Sound Alerts On' : 'Sound Alerts Muted'}
              </button>

              <button type="button" className={styles.iconBtn} onClick={handleTestSound}>
                <Bell size={14} aria-hidden="true" />
                Test Sound
              </button>

              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => void loadOrdersDesk()}
              >
                <RefreshCw size={14} aria-hidden="true" />
                Check Now
              </button>

              {unreadNotificationOrders.length > 0 && (
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={markAllOrdersSeen}
                >
                  Mark All Seen
                </button>
              )}
            </div>
          </div>

          {adminOrders.length === 0 ? (
            <p className={styles.mutedText}>
              No orders received yet. When a customer places an order at Checkout, a sound chime
              will play and their exact phone number and delivery address will appear here.
            </p>
          ) : (
            <div className={styles.notificationList}>
              {adminOrders.map((order) => {
                const isUnread = !seenOrderIds.includes(order.referenceId);
                return (
                  <article
                    key={order.referenceId}
                    className={`${styles.notificationCard} ${
                      isUnread ? styles.notificationCardUnread : ''
                    }`}
                  >
                    <div className={styles.notificationHeaderRow}>
                      <div className={styles.notificationTitleGroup}>
                        {isUnread && <span className={styles.newPill}>New</span>}
                        <strong className="tabular-nums">{order.referenceId}</strong>
                        <span className={styles.mutedText}>
                          {order.paymentMethod === 'enquiry' ? 'Enquiry' : 'COD'} •{' '}
                          {new Date(order.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className={styles.toolbarGroup}>
                        <strong className="tabular-nums">{formatINR(order.totalEstimate)}</strong>
                        {renderExpectedDeliveryControl(
                          order,
                          `Notification expected delivery for ${order.referenceId}`,
                        )}
                        <select
                          aria-label={`Notification status for ${order.referenceId}`}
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
                        {isUnread && (
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() => markOrderSeen(order.referenceId)}
                          >
                            Mark Seen
                          </button>
                        )}
                      </div>
                    </div>

                    <div className={styles.notificationDetailsGrid}>
                      <div className={styles.notificationFieldBox}>
                        <span className={styles.notificationFieldLabel}>Customer</span>
                        <span className={styles.notificationFieldValue}>
                          {order.customer.fullName}
                        </span>
                        <span className={styles.mutedText}>{order.customer.email}</span>
                      </div>

                      <div className={styles.notificationFieldBox}>
                        <span className={styles.notificationFieldLabel}>
                          <Phone size={11} aria-hidden="true" /> Phone Number
                        </span>
                        <span className={styles.notificationFieldValue}>
                          {order.customer.phone || 'Not provided'}
                        </span>
                        {order.customer.phone && (
                          <div className={styles.notificationInlineLinks}>
                            <a
                              href={`tel:${order.customer.phone.replace(/[^\d+]/g, '')}`}
                              className={styles.notificationQuickLink}
                            >
                              Call Customer
                            </a>
                            <a
                              href={buildWhatsAppUrl(
                                order.customer.phone,
                                `Hello ${order.customer.fullName}, we received your order ${order.referenceId} (${formatINR(order.totalEstimate)}) at ${settings.brandName}.`,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.notificationQuickLink}
                            >
                              WhatsApp
                            </a>
                          </div>
                        )}
                      </div>

                      <div className={styles.notificationFieldBox}>
                        <span className={styles.notificationFieldLabel}>
                          <MapPin size={11} aria-hidden="true" /> Delivery Address
                        </span>
                        <span className={styles.notificationFieldValue}>
                          {order.customer.address}
                        </span>
                        <span className={styles.mutedText}>
                          {order.customer.city}, {order.customer.state} - {order.customer.postalCode}
                        </span>
                      </div>
                    </div>

                    <div className={styles.notificationItemsLine}>
                      <strong>Items:</strong>{' '}
                      {order.items
                        .map((i) => `${i.name} (${i.variantLabel}) ×${i.quantity}`)
                        .join(', ')}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* =====================================================
          TAB 5: WEBSITE SETTINGS, BANNERS, CATEGORIES & TEAM
         ===================================================== */}
      {mainTab === 'settings' && isAdmin && (
        <section className={styles.card} aria-label="Website settings and team">
          <div className={styles.toolbar}>
            <div className={styles.subNav} role="tablist" aria-label="Website settings sections">
              <button
                type="button"
                role="tab"
                aria-selected={settingsSubTab === 'general'}
                className={`${styles.subNavBtn} ${
                  settingsSubTab === 'general' ? styles.subNavBtnActive : ''
                }`}
                onClick={() => setSettingsSubTab('general')}
              >
                Brand &amp; Shipping
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={settingsSubTab === 'contact'}
                className={`${styles.subNavBtn} ${
                  settingsSubTab === 'contact' ? styles.subNavBtnActive : ''
                }`}
                onClick={() => setSettingsSubTab('contact')}
              >
                Contact Info
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={settingsSubTab === 'banners'}
                className={`${styles.subNavBtn} ${
                  settingsSubTab === 'banners' ? styles.subNavBtnActive : ''
                }`}
                onClick={() => setSettingsSubTab('banners')}
              >
                Hero Banners
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={settingsSubTab === 'categories'}
                className={`${styles.subNavBtn} ${
                  settingsSubTab === 'categories' ? styles.subNavBtnActive : ''
                }`}
                onClick={() => setSettingsSubTab('categories')}
              >
                Categories
              </button>
              {isAdmin && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={settingsSubTab === 'team'}
                  className={`${styles.subNavBtn} ${
                    settingsSubTab === 'team' ? styles.subNavBtnActive : ''
                  }`}
                  onClick={() => setSettingsSubTab('team')}
                >
                  Team &amp; Admins
                </button>
              )}
            </div>

            {settingsSubTab !== 'categories' && settingsSubTab !== 'team' && (
              <button
                type="button"
                className={styles.iconBtn}
                onClick={async () => {
                  await resetSiteSettings();
                  setStatusMessage({
                    tone: 'info',
                    text: 'Restored default storefront branding, banners, and shipping.',
                  });
                }}
              >
                <RotateCcw size={13} aria-hidden="true" /> Reset Defaults
              </button>
            )}
          </div>

          {settingsSubTab === 'general' && (
            <form onSubmit={handleSaveWebsiteSettings} className={styles.sectionBlock}>
              <div className={styles.twoCol}>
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

              <div className={styles.twoCol}>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="site-brand-promise">
                    Footer Description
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
                    COD / Checkout Notice
                  </label>
                  <textarea
                    id="site-checkout-notice"
                    className={styles.textarea}
                    value={settingsDraft.demoNoticeShort}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, demoNoticeShort: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className={styles.footerBar}>
                <span className={styles.mutedText}>
                  Updates apply immediately across Header, Cart, Checkout &amp; Footer.
                </span>
                <Button type="submit" disabled={isSaving}>
                  <Save size={15} aria-hidden="true" />
                  {isSaving ? 'Saving...' : 'Save Website Settings'}
                </Button>
              </div>
            </form>
          )}

          {settingsSubTab === 'contact' && (
            <form onSubmit={handleSaveWebsiteSettings} className={styles.sectionBlock}>
              <div className={styles.twoCol}>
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
                    Support Phone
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
                  <label className={styles.fieldLabel} htmlFor="site-whatsapp">
                    WhatsApp Number
                  </label>
                  <input
                    id="site-whatsapp"
                    className={styles.input}
                    value={settingsDraft.contact.whatsapp}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        contact: { ...prev.contact, whatsapp: e.target.value },
                      }))
                    }
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="site-addr1">
                    Address Line 1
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
                    Address Line 2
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
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="site-hours">
                  Support Hours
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

              <div className={styles.footerBar}>
                <span className={styles.mutedText}>Shown on Contact Us page.</span>
                <Button type="submit" disabled={isSaving}>
                  <Save size={15} aria-hidden="true" />
                  {isSaving ? 'Saving...' : 'Save Website Settings'}
                </Button>
              </div>
            </form>
          )}

          {settingsSubTab === 'banners' && (
            <form onSubmit={handleSaveWebsiteSettings} className={styles.sectionBlock}>
              {settingsDraft.heroSlides.map((slide, sIdx) => (
                <div key={slide.id} className={styles.sectionBlock}>
                  <span className={styles.sectionHeading}>Home Banner Slide #{sIdx + 1}</span>
                  <div className={styles.twoCol}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor={`slide-eyebrow-${sIdx}`}>
                        Eyebrow Tag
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
                        Headline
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
                  </div>

                  <div className={styles.twoCol}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor={`slide-desc-${sIdx}`}>
                        Subtitle Copy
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

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor={`slide-image-${sIdx}`}>
                        Banner Image URL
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
                </div>
              ))}

              <div className={styles.footerBar}>
                <span className={styles.mutedText}>Changes update Home Page hero carousel live.</span>
                <Button type="submit" disabled={isSaving}>
                  <Save size={15} aria-hidden="true" />
                  {isSaving ? 'Saving...' : 'Save Website Settings'}
                </Button>
              </div>
            </form>
          )}

          {settingsSubTab === 'categories' && (
            <div className={styles.productList}>
              {categories.map((cat) => {
                const isCatOpen = editingCatSlug === cat.slug;
                return (
                  <div key={cat.slug} className={styles.sectionBlock} style={{ padding: 'var(--space-4)' }}>
                    <div className={styles.toolbar}>
                      <div className={styles.productLeft}>
                        <img src={cat.image} alt="" className={styles.thumb} />
                        <div>
                          <div className={styles.productName}>{cat.name}</div>
                          <div className={styles.mutedText}>{cat.shortDescription}</div>
                        </div>
                      </div>

                      <div className={styles.toolbarGroup}>
                        <button
                          type="button"
                          className={styles.iconBtn}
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
                        <button
                          type="button"
                          className={styles.dangerBtn}
                          disabled={categories.length <= 1}
                          aria-label={`Remove category ${cat.name}`}
                          onClick={() => {
                            const countInCat = products.filter(
                              (p) => p.categorySlug === cat.slug,
                            ).length;
                            if (countInCat > 0) {
                              setConfirmDeleteCatSlug(
                                confirmDeleteCatSlug === cat.slug ? null : cat.slug,
                              );
                              return;
                            }
                            void (async () => {
                              const res = await deleteCategory(cat.slug);
                              if (res.ok) {
                                if (catalogCatFilter === cat.slug) setCatalogCatFilter('all');
                                if (editingCatSlug === cat.slug) setEditingCatSlug(null);
                                showToast(`Deleted category "${cat.name}"`);
                                setStatusMessage({
                                  tone: 'info',
                                  text: `Deleted category "${cat.name}".`,
                                });
                              } else {
                                setStatusMessage({
                                  tone: 'error',
                                  text: res.error ?? 'Failed to delete category.',
                                });
                              }
                            })();
                          }}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {confirmDeleteCatSlug === cat.slug && (
                      <div className={styles.confirmDeleteRow}>
                        <span className={styles.mutedText}>
                          Reassign its products to another category and delete &ldquo;{cat.name}&rdquo;?
                        </span>
                        <div className={styles.toolbarGroup}>
                          <button
                            type="button"
                            className={styles.newCategoryCreateBtn}
                            onClick={() =>
                              void (async () => {
                                const res = await deleteCategory(cat.slug);
                                setConfirmDeleteCatSlug(null);
                                if (res.ok) {
                                  if (catalogCatFilter === cat.slug) setCatalogCatFilter('all');
                                  if (editingCatSlug === cat.slug) setEditingCatSlug(null);
                                  showToast(`Deleted "${cat.name}"`);
                                  setStatusMessage({
                                    tone: 'info',
                                    text: `Deleted category "${cat.name}".`,
                                  });
                                } else {
                                  setStatusMessage({
                                    tone: 'error',
                                    text: res.error ?? 'Failed to delete category.',
                                  });
                                }
                              })()
                            }
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            className={styles.galleryClearBtn}
                            onClick={() => setConfirmDeleteCatSlug(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {isCatOpen && (
                      <div className={styles.sectionBlock}>
                        <div className={styles.twoCol}>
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
                              Category Image URL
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
                              setCatDraft((prev) => ({ ...prev, shortDescription: e.target.value }))
                            }
                          />
                        </div>

                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel} htmlFor={`cat-intro-${cat.slug}`}>
                            Category Intro Copy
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

                        <div className={styles.footerBar}>
                          <span />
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
          )}

          {settingsSubTab === 'team' && isAdmin && (
            <div className={styles.sectionBlock}>
              <form onSubmit={handleCreateStaff} className={styles.sectionBlock}>
                <div className={styles.twoCol}>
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
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="staff-role">
                      Role
                    </label>
                    <select
                      id="staff-role"
                      className={styles.select}
                      value={newStaffRole}
                      onChange={(e) => setNewStaffRole(e.target.value as 'shop_staff' | 'admin')}
                    >
                      <option value="shop_staff">Shop Staff (`shop_staff`)</option>
                      <option value="admin">Superadmin (`admin`)</option>
                    </select>
                  </div>
                </div>

                <div className={styles.footerBar}>
                  <span className={styles.mutedText}>Create logins for co-admins or staff.</span>
                  <Button type="submit" size="sm">
                    <UserPlus size={14} aria-hidden="true" /> Create Team Account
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
                            {isSelf && <span className={styles.pillGreen}> You</span>}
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
                              className={account.isActive ? styles.pillGreen : styles.pillRed}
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
            </div>
          )}
        </section>
      )}
    </div>
  );
}
