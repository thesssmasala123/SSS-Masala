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
    id: 'offer-podis',
    badge: 'Regional Pantry Favourites',
    title: 'Traditional Podis & Everyday Masalas',
    description:
      'Explore Tamarind Leaves Powder, Groundnut Seeds Powder, Pappula (Talimpu) Powder, Sambar, Rasam, and Biryani Masala.',
    ctaLabel: 'Browse Masalas & Podis',
    ctaTo: '/category/masalas',
  },
  {
    id: 'offer-pickles',
    badge: 'Homestyle Jars',
    title: 'Mango, Tomato, Lemon & Chicken Pickles',
    description:
      'Richly spiced vegetarian pickles alongside our signature spicy boneless Chicken Pickle in sealed glass jars.',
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
    title: 'Everyday Kitchen Essentials',
    description:
      'From Mirchi, Turmeric, and Coriander powders to fresh Dosa/Idli batters, podis, and pickles for complete meals.',
  },
  {
    title: 'Clear Storage Guidance',
    description:
      'Care instructions tailored to dry spice powders, chilled batters/pastes, and oil-cured pickles.',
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
      'Having Mirchi Powder, Groundnut Seeds Powder, Dosa Batter, and Mango Pickle all in one clear storefront makes weekly pantry planning effortless.',
    author: 'Ananya R. (Sample Reader Quote)',
    location: 'Bengaluru',
    sampleLabel: 'Illustrative placeholder quote',
  },
  {
    id: 'quote-2',
    quote:
      'Pappula (Talimpu) Powder and Tamarind Leaves Powder paired with hot rice and ghee feel just like classic home cooking.',
    author: 'Karthik M. (Sample Reader Quote)',
    location: 'Hyderabad',
    sampleLabel: 'Illustrative placeholder quote',
  },
  {
    id: 'quote-3',
    quote:
      'Clear storage guidance for both chilled batters and spicy Chicken Pickle makes ordering straightforward on mobile.',
    author: 'Priya S. (Sample Reader Quote)',
    location: 'Vijayawada',
    sampleLabel: 'Illustrative placeholder quote',
  },
];

export const FAQ_ITEMS: FaqEntry[] = [
  {
    id: 'faq-store-masalas',
    question: 'How should spice powders, masalas, and podis be stored?',
    answer:
      'Keep Mirchi, Turmeric, Coriander, Coconut Powder, Masalas, and Podis in airtight containers in a cool, dry place away from stove steam and direct sunlight. Always use a dry spoon.',
  },
  {
    id: 'faq-store-batters',
    question: 'How should Dosa Batter, Idli Batter, and Ginger-Garlic Paste be stored?',
    answer:
      'Keep fresh Dosa and Idli batters refrigerated continuously at 0–4 °C (do not freeze). Refrigerate Ginger and Garlic Paste immediately after opening and always scoop with a clean, dry spoon.',
  },
  {
    id: 'faq-store-pickles',
    question: 'What is the best way to store Mango, Tomato, Lemon, and Chicken pickles?',
    answer:
      'Keep pickle jars tightly capped, use a completely dry spoon every time, and refrigerate Chicken Pickle or opened jars as recommended for extended freshness.',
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
      'The ₹49 shipping estimate (free estimate above ₹499) is illustrative only for this static prototype. Actual shipping regions (especially for chilled batters and meat pickles), carrier timelines, and return rules must be published after operational sign-off before commercial launch.',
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
        heading: '2. Planned Dispatch & Cold-Chain Handling (Template)',
        body: 'Before commercial launch, specify local delivery zones for chilled Dosa/Idli Batters versus pan-India courier timelines for dry Spice Powders, Podis, and sealed glass Pickle jars.',
      },
      {
        heading: '3. Returns & Damaged Jars (Template)',
        body: 'Food and sealed spice products follow strict food-safety return rules. Specify the photo-proof window for transit-damaged jars or tampered seals once approved by business operations.',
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
        body: 'In this static demonstration build, cart and wishlist selections are stored locally in your browser (localStorage). Demo checkout entries are kept only in temporary session memory to display the sample confirmation page and are never sent to an external server.',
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
