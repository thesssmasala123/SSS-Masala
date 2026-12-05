export interface OfferItem {
  id: string;
  badge: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaTo: string;
}

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

export interface TestimonialPlaceholder {
  id: string;
  quote: string;
  author: string;
  location: string;
  sampleLabel: string;
}

export interface PolicyContent {
  slug: string;
  title: string;
  lastUpdatedNote: string;
  sections: { heading: string; body: string }[];
}

export const HOME_OFFERS: OfferItem[] = [
  {
    id: 'offer-combos',
    badge: 'Sample Bundle Preview',
    title: 'Everyday Kitchen Starter Set',
    description:
      'Pair four essential powders and garam masala in one convenience bundle—designed for new kitchens or pantry refills.',
    ctaLabel: 'View Combo Packs',
    ctaTo: '/category/combo-packs',
  },
  {
    id: 'offer-pickles',
    badge: 'Seasonal Tasting',
    title: 'Pickle Tasting Trio Box',
    description:
      'Explore Mango, Lemon, and Roasted Garlic pickles together in 300 g glass jars. Sample offer copy for storefront preview.',
    ctaLabel: 'Explore Pickles',
    ctaTo: '/category/pickles',
  },
];

export const BRAND_PILLARS = [
  {
    title: 'Ingredient Transparency',
    description:
      'Every product detail page clearly lists recipe ingredients, allergen notes, and practical pack sizes before you add to cart.',
  },
  {
    title: 'Practical Pack Sizes',
    description:
      'Choose compact 100 g pouches for aromatic blends, 250 g–1 kg packs for staples, or 300 g–500 g sealed jars for pickles.',
  },
  {
    title: 'Clear Storage Guidance',
    description:
      'Simple care instructions on every item help preserve spice aroma and pickle freshness in Indian kitchen conditions.',
  },
  {
    title: 'Honest Demo Storefront',
    description:
      'Built as a transparent front-end prototype: browse, filter, manage your cart, and preview checkout with zero payment collection.',
  },
];

export const SAMPLE_TESTIMONIALS: TestimonialPlaceholder[] = [
  {
    id: 'quote-1',
    quote:
      'Having pack sizes, clear ingredient lists, and storage notes right on the product page makes everyday pantry shopping effortless.',
    author: 'Ananya R. (Sample Reader Quote)',
    location: 'Bengaluru',
    sampleLabel: 'Illustrative placeholder quote',
  },
  {
    id: 'quote-2',
    quote:
      'The pickle tasting trio format is a thoughtful way to compare regional flavours without committing to oversized jars first.',
    author: 'Karthik M. (Sample Reader Quote)',
    location: 'Hyderabad',
    sampleLabel: 'Illustrative placeholder quote',
  },
  {
    id: 'quote-3',
    quote:
      'Clean mobile navigation and instant search made finding sambar powder and whole cardamom quick while cooking.',
    author: 'Priya S. (Sample Reader Quote)',
    location: 'Chennai',
    sampleLabel: 'Illustrative placeholder quote',
  },
];

export const FAQ_ITEMS: FaqEntry[] = [
  {
    id: 'faq-store-masalas',
    question: 'How should masalas and spice powders be stored at home?',
    answer:
      'Keep spice powders and blended masalas in airtight glass or food-grade steel containers away from stove steam, moisture, and direct sunlight. Always scoop with a completely dry spoon.',
  },
  {
    id: 'faq-store-pickles',
    question: 'What is the best way to keep traditional pickles fresh?',
    answer:
      'Store pickle jars tightly capped in a cool, dry place. Always use a clean, dry spoon, ensure oil stays slightly above the pickle pieces where applicable, and refrigerate after opening if preferred in warm, humid weather.',
  },
  {
    id: 'faq-pack-sizes',
    question: 'How do I choose between 100 g, 250 g, and 500 g pack sizes?',
    answer:
      'For aromatic finishing blends like Garam Masala or Biryani Masala, smaller 100 g packs help keep oils fresh. For daily staples such as Turmeric, Chilli, or Coriander Powder, 250 g or 500 g packs are practical for frequent cooking.',
  },
  {
    id: 'faq-demo-checkout',
    question: 'Is this a live online store or a demonstration website?',
    answer:
      'This Version 1 site is a static demonstration storefront. You can search products, manage your cart and wishlist, and submit the demo checkout form to preview the flow—no real order, payment, or shipping dispatch occurs.',
  },
  {
    id: 'faq-shipping-placeholder',
    question: 'How do shipping estimates and returns work? (Placeholder)',
    answer:
      'The ₹49 shipping estimate (free estimate above ₹499) is illustrative only for this static prototype. Actual shipping regions, carrier timelines, and return rules must be published after owner and operational sign-off before commercial launch.',
  },
];

export const POLICY_DOCUMENTS: Record<string, PolicyContent> = {
  'shipping-returns': {
    slug: 'shipping-returns',
    title: 'Shipping & Returns Policy (Placeholder Template)',
    lastUpdatedNote: 'Draft template for owner & legal review — not active commercial terms.',
    sections: [
      {
        heading: '1. Demonstration Storefront Notice',
        body: 'No orders, shipments, or courier dispatches are fulfilled from this static Version 1 prototype. Any ₹49 shipping estimate or ₹499 free-shipping threshold shown in the cart is strictly illustrative.',
      },
      {
        heading: '2. Planned Dispatch & Packaging (Template)',
        body: 'Before commercial launch, insert verified dispatch cut-off times, serviceable PIN codes across India, moisture-resistant packaging notes for glass pickle jars, and carrier tracking timelines.',
      },
      {
        heading: '3. Returns, Damaged Jars & Perishables (Template)',
        body: 'Food and sealed spice products generally follow strict food-safety return rules. Specify the photo-proof window for transit-damaged jars or tampered seals once approved by business operations.',
      },
    ],
  },
  privacy: {
    slug: 'privacy',
    title: 'Privacy Policy (Placeholder Template)',
    lastUpdatedNote: 'Draft template for owner & legal review — no personal data is transmitted in v1.',
    sections: [
      {
        heading: '1. Static Demo Data Handling',
        body: 'In this static demonstration build, cart and wishlist selections are stored locally in your browser (localStorage). Demo checkout entries are kept only in temporary session memory to display the sample confirmation page and are never sent to an external server or database.',
      },
      {
        heading: '2. Future Production Data Collection (Template)',
        body: 'Before launching live e-commerce functionality, update this document with details covering customer accounts, order records, payment processor disclosures, cookie consent, and data deletion contacts compliant with applicable Indian privacy laws.',
      },
    ],
  },
  terms: {
    slug: 'terms',
    title: 'Terms of Use (Placeholder Template)',
    lastUpdatedNote: 'Draft template for owner & legal review — Version 1 static showcase.',
    sections: [
      {
        heading: '1. Prototype & Sample Content Disclaimer',
        body: 'All product prices, descriptions, sample ingredient lists, allergen notes, and demo order references displayed on this Version 1 website are illustrative placeholders prepared for storefront design and flow review.',
      },
      {
        heading: '2. Regulatory & Food Labelling Review',
        body: 'Final commercial release requires verified net weights, FSSAI registration details, tested allergen disclosures, and approved business contact details.',
      },
    ],
  },
};
