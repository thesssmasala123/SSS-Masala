import { Router } from 'express';
import type { Db } from 'mongodb';
import { requireRole } from '../middleware/authMiddleware.js';

export interface ServerHeroSlide {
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

export interface ServerSiteSettings {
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
  heroSlides: ServerHeroSlide[];
}

export const DEFAULT_SITE_SETTINGS: ServerSiteSettings = {
  brandName: 'SSS Masala & Pickles',
  shortName: 'SSS Masala',
  tagline: 'Authentic Spice Powders, Podis, Batters & Pickles',
  announcementText:
    'Cash on Delivery & Order Enquiry Available • Prices in INR (₹) • Free shipping estimate on orders ₹499+',
  demoShippingFee: 49,
  freeShippingThreshold: 499,
  demoNoticeShort:
    'Orders are saved for Cash on Delivery or Enquiry confirmation — no online card/UPI payment is processed on this site.',
  brandPromise:
    'Thoughtfully presented kitchen staples—from vibrant spice powders and roasted podis to fresh batters and homestyle pickles.',
  contact: {
    email: 'mahaboobtajshaik@gmail.com',
    phone: '+91 63044 12656',
    whatsapp: '+91 93928 88757',
    addressLine1: 'D.No. 54/108-7-1, Kagithalapenta, Chemmumiyyah Pet',
    addressLine2: 'YSR Kadapa, Andhra Pradesh 516003, India',
    hours: 'Mon – Sat, 9:30 AM – 6:30 PM IST',
  },
  heroCopy: {
    eyebrow: 'Artisanal Pantry Favourites',
    headline: 'Bring Home the Taste of Tradition',
    supportingLine:
      'Explore aromatic spice powders, South Indian podis, fresh batters, ginger-garlic paste, and traditional pickles.',
    primaryCtaLabel: 'Shop All Products',
    secondaryCtaLabel: 'Explore Pickles',
  },
  heroSlides: [
    {
      id: 'tradition',
      eyebrow: 'Pure Spices & Pickles',
      headline: 'Bring Home the Taste of Tradition',
      description:
        'Fresh spice powders, everyday masalas, dosa batters, and homemade pickles made for your kitchen.',
      primaryLabel: 'Shop All Products',
      primaryTo: '/shop',
      secondaryLabel: 'Explore Pickles',
      secondaryTo: '/category/pickles',
      image: '/images/hero/pantry-hero.jpg',
      imageAlt:
        'Assorted Indian masalas, spices in brass bowls, and traditional glass pickle jars on cream linen',
    },
    {
      id: 'batters-pastes',
      eyebrow: 'Fresh Every Day',
      headline: 'Fresh Dosa Batter & Ginger-Garlic Paste',
      description:
        'Ready-to-cook Dosa Batter, soft Idli Batter, and smooth Ginger and Garlic Paste for quick daily meals.',
      primaryLabel: 'Shop Pastes & Batters',
      primaryTo: '/category/batters-pastes',
      secondaryLabel: 'Browse Pickles',
      secondaryTo: '/category/pickles',
      image: '/images/hero/batters-paste-banner.jpg',
      imageAlt:
        'Stoneware bowl of fermented idli and dosa batter beside fluffy idlis, golden dosa, and a glass jar of creamy ginger-garlic paste with whole garlic and fresh ginger',
    },
    {
      id: 'craft',
      eyebrow: 'Daily Kitchen Spices',
      headline: 'Fresh Spice Powders & Masala Mixes',
      description:
        'Everyday Chilli, Turmeric, and Coriander powders along with Sambar, Rasam, Biryani Masala, and roasted podis.',
      primaryLabel: 'Shop Masalas & Podis',
      primaryTo: '/category/masalas',
      secondaryLabel: 'Shop Spice Powders',
      secondaryTo: '/category/spice-powders',
      image: '/images/hero/powders-podis-banner.jpg',
      imageAlt:
        'Brass and ceramic bowls filled with vibrant chilli, turmeric, and coriander powders alongside sambar masala and roasted groundnut podi',
    },
  ],
};

function cleanStr(value: unknown, fallback: string, maxLen = 400): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function mergeSettings(raw: Partial<ServerSiteSettings> | null | undefined): ServerSiteSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_SITE_SETTINGS;
  const feeNum = Number(raw.demoShippingFee);
  const freeNum = Number(raw.freeShippingThreshold);

  const slides =
    Array.isArray(raw.heroSlides) && raw.heroSlides.length > 0
      ? raw.heroSlides.map((slide, idx) => {
          const fallback = DEFAULT_SITE_SETTINGS.heroSlides[idx] ?? DEFAULT_SITE_SETTINGS.heroSlides[0];
          return {
            id: cleanStr(slide?.id, fallback.id, 60),
            eyebrow: cleanStr(slide?.eyebrow, fallback.eyebrow, 80),
            headline: cleanStr(slide?.headline, fallback.headline, 140),
            description: cleanStr(slide?.description, fallback.description, 320),
            primaryLabel: cleanStr(slide?.primaryLabel, fallback.primaryLabel, 60),
            primaryTo: cleanStr(slide?.primaryTo, fallback.primaryTo, 120),
            secondaryLabel: cleanStr(slide?.secondaryLabel, fallback.secondaryLabel, 60),
            secondaryTo: cleanStr(slide?.secondaryTo, fallback.secondaryTo, 120),
            image: cleanStr(slide?.image, fallback.image, 300),
            imageAlt: cleanStr(slide?.imageAlt, fallback.imageAlt, 240),
          };
        })
      : DEFAULT_SITE_SETTINGS.heroSlides;

  const firstSlide = slides[0] ?? DEFAULT_SITE_SETTINGS.heroSlides[0];
  return {
    brandName: cleanStr(raw.brandName, DEFAULT_SITE_SETTINGS.brandName, 100),
    shortName: cleanStr(raw.shortName, DEFAULT_SITE_SETTINGS.shortName, 60),
    tagline: cleanStr(raw.tagline, DEFAULT_SITE_SETTINGS.tagline, 160),
    announcementText: cleanStr(raw.announcementText, DEFAULT_SITE_SETTINGS.announcementText, 240),
    demoShippingFee:
      Number.isFinite(feeNum) && feeNum >= 0
        ? Math.round(feeNum)
        : DEFAULT_SITE_SETTINGS.demoShippingFee,
    freeShippingThreshold:
      Number.isFinite(freeNum) && freeNum >= 0
        ? Math.round(freeNum)
        : DEFAULT_SITE_SETTINGS.freeShippingThreshold,
    demoNoticeShort: cleanStr(raw.demoNoticeShort, DEFAULT_SITE_SETTINGS.demoNoticeShort, 320),
    brandPromise: cleanStr(raw.brandPromise, DEFAULT_SITE_SETTINGS.brandPromise, 320),
    contact: {
      email: cleanStr(raw.contact?.email, DEFAULT_SITE_SETTINGS.contact.email, 120),
      phone: cleanStr(raw.contact?.phone, DEFAULT_SITE_SETTINGS.contact.phone, 40),
      whatsapp: cleanStr(raw.contact?.whatsapp, DEFAULT_SITE_SETTINGS.contact.whatsapp, 40),
      addressLine1: cleanStr(raw.contact?.addressLine1, DEFAULT_SITE_SETTINGS.contact.addressLine1, 200),
      addressLine2: cleanStr(raw.contact?.addressLine2, DEFAULT_SITE_SETTINGS.contact.addressLine2, 200),
      hours: cleanStr(raw.contact?.hours, DEFAULT_SITE_SETTINGS.contact.hours, 120),
    },
    heroCopy: {
      eyebrow: cleanStr(raw.heroCopy?.eyebrow, firstSlide.eyebrow, 80),
      headline: cleanStr(raw.heroCopy?.headline, firstSlide.headline, 140),
      supportingLine: cleanStr(raw.heroCopy?.supportingLine, firstSlide.description, 320),
      primaryCtaLabel: cleanStr(raw.heroCopy?.primaryCtaLabel, firstSlide.primaryLabel, 60),
      secondaryCtaLabel: cleanStr(raw.heroCopy?.secondaryCtaLabel, firstSlide.secondaryLabel, 60),
    },
    heroSlides: slides,
  };
}

export function createSettingsRouter(getDbFn: () => Db | null): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    try {
      const db = getDbFn();
      if (db) {
        const col = db.collection<ServerSiteSettings & { _id?: string }>('site_settings');
        if (typeof col?.findOne === 'function') {
          const doc = await col.findOne({ _id: 'storefront' }, { projection: { _id: 0, updatedAt: 0 } });
          if (doc) {
            res.json({ source: 'mongodb', settings: mergeSettings(doc) });
            return;
          }
        }
      }
      res.json({ source: 'local', settings: DEFAULT_SITE_SETTINGS });
    } catch {
      res.json({ source: 'local', settings: DEFAULT_SITE_SETTINGS });
    }
  });

  router.put('/', requireRole('admin'), async (req, res) => {
    const db = getDbFn();
    if (!db) {
      res.status(503).json({
        error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
      });
      return;
    }

    const col = db.collection<ServerSiteSettings & { _id?: string; updatedAt?: Date }>('site_settings');
    const current =
      typeof col?.findOne === 'function'
        ? await col.findOne({ _id: 'storefront' }, { projection: { _id: 0, updatedAt: 0 } })
        : null;

    const incoming = (req.body ?? {}) as Partial<ServerSiteSettings>;
    const merged = mergeSettings({
      ...DEFAULT_SITE_SETTINGS,
      ...current,
      ...incoming,
      contact: {
        ...DEFAULT_SITE_SETTINGS.contact,
        ...(current?.contact ?? {}),
        ...(incoming.contact ?? {}),
      },
      heroCopy: {
        ...DEFAULT_SITE_SETTINGS.heroCopy,
        ...(current?.heroCopy ?? {}),
        ...(incoming.heroCopy ?? {}),
      },
      heroSlides:
        Array.isArray(incoming.heroSlides) && incoming.heroSlides.length > 0
          ? incoming.heroSlides
          : current?.heroSlides ?? DEFAULT_SITE_SETTINGS.heroSlides,
    });

    if (typeof col?.updateOne === 'function') {
      await col.updateOne(
        { _id: 'storefront' },
        { $set: { ...merged, updatedAt: new Date() } },
        { upsert: true },
      );
    }

    res.json({ ok: true, source: 'mongodb', settings: merged });
  });

  return router;
}
