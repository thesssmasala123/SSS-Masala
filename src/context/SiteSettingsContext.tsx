import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { SITE_CONFIG } from '../config/site';

export interface HeroSlideConfig {
  id: string;
  eyebrow: string;
  headline: string;
  description: string;
  primaryLabel: string;
  primaryTo: string;
  secondaryLabel: string;
  secondaryTo: string;
  image: string;
  imageAlt: string;
}

export interface SiteSettings {
  brandName: string;
  shortName: string;
  tagline: string;
  announcementText: string;
  demoShippingFee: number;
  freeShippingThreshold: number;
  demoNoticeShort: string;
  brandPromise: string;
  contact: {
    email: string;
    phone: string;
    whatsapp: string;
    addressLine1: string;
    addressLine2: string;
    hours: string;
  };
  heroCopy: {
    eyebrow: string;
    headline: string;
    supportingLine: string;
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
  };
  heroSlides: HeroSlideConfig[];
}

export const DEFAULT_STORE_SETTINGS: SiteSettings = {
  brandName: SITE_CONFIG.brandName,
  shortName: SITE_CONFIG.shortName,
  tagline: SITE_CONFIG.tagline,
  announcementText: SITE_CONFIG.announcementText,
  demoShippingFee: SITE_CONFIG.demoShippingFee,
  freeShippingThreshold: SITE_CONFIG.freeShippingThreshold,
  demoNoticeShort: SITE_CONFIG.demoNoticeShort,
  brandPromise: SITE_CONFIG.brandPromise,
  contact: { ...SITE_CONFIG.contact },
  heroCopy: { ...SITE_CONFIG.heroCopy },
  heroSlides: [
    {
      id: 'tradition',
      eyebrow: 'Pure Spices & Pickles',
      headline: SITE_CONFIG.heroCopy.headline,
      description: 'Pure spices, masalas, batters & homemade pickles.',
      primaryLabel: SITE_CONFIG.heroCopy.primaryCtaLabel,
      primaryTo: '/shop',
      secondaryLabel: SITE_CONFIG.heroCopy.secondaryCtaLabel,
      secondaryTo: '/category/pickles',
      image: '/images/products/mirchi-powder.jpg',
      imageAlt:
        'THE SSS MASALA Chilli Powder alongside our signature everyday spice blends and homemade pickles',
    },
    {
      id: 'batters-pastes',
      eyebrow: 'Fresh Every Day',
      headline: 'Fresh Dosa Batter & Ginger-Garlic Paste',
      description: 'Soft idli-dosa batters & fresh ginger-garlic paste.',
      primaryLabel: 'Shop Pastes & Batters',
      primaryTo: '/category/batters-pastes',
      secondaryLabel: 'Browse Pickles',
      secondaryTo: '/category/pickles',
      image: '/images/products/dosa-batter.jpg',
      imageAlt:
        'Fresh stone-ground Dosa Batter, Idli Batter, and Ginger-Garlic Paste from THE SSS MASALA & KIRANA',
    },
    {
      id: 'craft',
      eyebrow: 'Daily Kitchen Spices',
      headline: 'Fresh Spice Powders & Masala Mixes',
      description: 'Pure spice powders, masala mixes & roasted podis.',
      primaryLabel: 'Shop Masalas & Podis',
      primaryTo: '/category/masalas',
      secondaryLabel: 'Shop Spice Powders',
      secondaryTo: '/category/spice-powders',
      image: '/images/products/biryani-masala.jpg',
      imageAlt:
        'Aromatic Biryani Masala, Rasam Powder, and Turmeric Powder blended in small batches',
    },
  ],
};

const SETTINGS_STORAGE_KEY = 'sss_masala_site_settings_v1';

function isLegacyDefaultPhone(value?: string): boolean {
  const digits = (value ?? '').replace(/\D/g, '');
  return (
    !digits ||
    digits === '6304412656' ||
    digits === '916304412656' ||
    digits === '9392888757' ||
    digits === '919392888757'
  );
}

function mergeWithDefaults(raw: Partial<SiteSettings> | null | undefined): SiteSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_STORE_SETTINGS;
  return {
    ...DEFAULT_STORE_SETTINGS,
    ...raw,
    brandName:
      !raw.brandName || raw.brandName === 'SSS Masala & Pickles'
        ? DEFAULT_STORE_SETTINGS.brandName
        : raw.brandName,
    contact: {
      ...DEFAULT_STORE_SETTINGS.contact,
      ...(raw.contact ?? {}),
      phone: isLegacyDefaultPhone(raw.contact?.phone)
        ? DEFAULT_STORE_SETTINGS.contact.phone
        : raw.contact?.phone ?? DEFAULT_STORE_SETTINGS.contact.phone,
      whatsapp: isLegacyDefaultPhone(raw.contact?.whatsapp)
        ? DEFAULT_STORE_SETTINGS.contact.whatsapp
        : raw.contact?.whatsapp ?? DEFAULT_STORE_SETTINGS.contact.whatsapp,
    },
    heroCopy: {
      ...DEFAULT_STORE_SETTINGS.heroCopy,
      ...(raw.heroCopy ?? {}),
    },
    heroSlides:
      Array.isArray(raw.heroSlides) && raw.heroSlides.length > 0
        ? raw.heroSlides.map((s, idx) => {
            const fallback =
              DEFAULT_STORE_SETTINGS.heroSlides[idx] ?? DEFAULT_STORE_SETTINGS.heroSlides[0];
            const isLegacyHeroImage =
              typeof s.image === 'string' && s.image.startsWith('/images/hero/');
            return {
              ...fallback,
              ...s,
              ...(isLegacyHeroImage
                ? { image: fallback.image, imageAlt: fallback.imageAlt }
                : {}),
            };
          })
        : DEFAULT_STORE_SETTINGS.heroSlides,
  };
}

function loadLocalSettings(): SiteSettings {
  if (typeof window === 'undefined') return DEFAULT_STORE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_STORE_SETTINGS;
    return mergeWithDefaults(JSON.parse(raw) as Partial<SiteSettings>);
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

function saveLocalSettings(next: SiteSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

interface UpdateSettingsResult {
  ok: boolean;
  settings?: SiteSettings;
  persistedToDb: boolean;
  error?: string;
}

interface SiteSettingsContextValue {
  settings: SiteSettings;
  updateSiteSettings: (updates: Partial<SiteSettings>) => Promise<UpdateSettingsResult>;
  resetSiteSettings: () => Promise<void>;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  settings: DEFAULT_STORE_SETTINGS,
  updateSiteSettings: async (updates) => ({
    ok: true,
    settings: mergeWithDefaults(updates),
    persistedToDb: false,
  }),
  resetSiteSettings: async () => {},
});

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(() => loadLocalSettings());

  useEffect(() => {
    const controller = new AbortController();
    async function hydrateSettings() {
      try {
        const res = await fetch('/api/settings', { signal: controller.signal });
        if (!res.ok) return;
        const json = (await res.json()) as { source?: string; settings?: Partial<SiteSettings> };
        if (json.source === 'mongodb' && json.settings) {
          const merged = mergeWithDefaults(json.settings);
          setSettings(merged);
          saveLocalSettings(merged);
        }
      } catch {
        // Offline / test fallback handled cleanly
      }
    }
    void hydrateSettings();
    return () => controller.abort();
  }, []);

  const updateSiteSettings = useCallback(
    async (updates: Partial<SiteSettings>): Promise<UpdateSettingsResult> => {
      const candidate = mergeWithDefaults({
        ...settings,
        ...updates,
        contact: {
          ...settings.contact,
          ...(updates.contact ?? {}),
        },
        heroCopy: {
          ...settings.heroCopy,
          ...(updates.heroCopy ?? {}),
        },
        heroSlides:
          updates.heroSlides && updates.heroSlides.length > 0
            ? updates.heroSlides
            : settings.heroSlides,
      });

      let finalSettings = candidate;
      let persistedToDb = false;

      try {
        const res = await fetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(candidate),
        });
        if (res.ok) {
          const json = (await res.json()) as { source?: string; settings?: Partial<SiteSettings> };
          if (json.settings) {
            finalSettings = mergeWithDefaults(json.settings);
          }
          persistedToDb = json.source === 'mongodb';
        } else if ([400, 401, 403, 503].includes(res.status)) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          return {
            ok: false,
            persistedToDb: false,
            error: errJson.error ?? `Request rejected (${res.status}).`,
          };
        }
      } catch {
        // Persist in browser localStorage when server is offline or unmocked
      }

      setSettings(finalSettings);
      saveLocalSettings(finalSettings);
      return { ok: true, settings: finalSettings, persistedToDb };
    },
    [settings],
  );

  const resetSiteSettings = useCallback(async () => {
    await updateSiteSettings(DEFAULT_STORE_SETTINGS);
  }, [updateSiteSettings]);

  const value = useMemo<SiteSettingsContextValue>(
    () => ({ settings, updateSiteSettings, resetSiteSettings }),
    [settings, updateSiteSettings, resetSiteSettings],
  );

  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
}

export function useSiteSettings(): SiteSettingsContextValue {
  return useContext(SiteSettingsContext);
}
