# SSS Masala & Pickles — Static Storefront (Version 1 Prototype)

A responsive, accessible, static front-end e-commerce demonstration built against the **Spice & Pickle PRD (v1.0)**.

> **Important Non-Production Notice:** This Version 1 site is a static demonstration storefront. Sample prices (in INR `₹`), sample recipes/ingredient lists, stock indicators, customer quote placeholders, and demo checkout submissions operate purely in the browser. **No payment processing, user accounts, live inventory, or real order dispatch exist.**

---

## Tech Stack

- **React 19 + TypeScript + Vite 6**
- **React Router DOM v7** (`/` through `/policies/*` + SPA hosting fallback configs)
- **Vanilla CSS Design Tokens & CSS Modules** (WCAG 2.2 AA palette & keyboard focus indicators)
- **Lucide React** (tree-shaken iconography)
- **Vitest + React Testing Library + jsdom**

## Prerequisites

- **Node.js** `>= 20.x` (tested on `v24.18.0`)
- **npm** `>= 10.x` (tested on `11.16.0`)

## Setup & Commands

```bash
# Install dependencies
npm install

# Start local development server
npm run dev

# Type-check TypeScript
npm run typecheck

# Run automated unit & UI integration tests
npm test

# Build static production bundle into dist/
npm run build

# Preview production build locally
npm run preview
```

## Project Structure & Key Files

- **Brand & Store Config:** [src/config/site.ts](src/config/site.ts) — change brand name, demo contact details, and shipping threshold in one place.
- **Catalogue Data:** [src/data/categories.json](src/data/categories.json) (4 categories) and [src/data/products.json](src/data/products.json) (17 products: Spice Powders, Masalas & Podis, Pastes & Batters, and Pickles).
- **Editorial & Policy Templates:** [src/data/content.ts](src/data/content.ts).
- **Service Boundaries:** `src/services/` (`catalogueService.ts`, `cartStorage.ts`, `wishlistStorage.ts`, `checkoutService.ts`, `analyticsService.ts`).
- **Asset Licensing & Notes:** [ASSETS.md](ASSETS.md).
- **Acceptance & QA Matrix:** [QA_CHECKLIST.md](QA_CHECKLIST.md).

## Static Deployment Instructions

The `npm run build` command emits a static site in `dist/` ready for:

- **Netlify:** Already configured via [public/_redirects](public/_redirects) (`/* /index.html 200`). Set build command to `npm run build` and publish directory to `dist`.
- **Vercel:** Already configured via [vercel.json](vercel.json) SPA rewrite rule. Framework preset: Vite.
- **GitHub Pages:** Includes [public/404.html](public/404.html) + recovery logic in `src/App.tsx` for nested client-side routes. If deploying under a repository subpath (`/repo-name/`), set `base: '/repo-name/'` in `vite.config.ts`.

## Known Limitations (Version 1)

- Cart (`sss_masala_demo_cart_v1`) and wishlist (`sss_masala_demo_wishlist_v1`) persist only in browser `localStorage`.
- Demo order confirmation persists briefly in `sessionStorage` and clears the cart without contacting any server.
- Sample ingredient lists, allergen warnings, and policy documents require owner and legal/FSSAI verification before commercial launch.

## Recommended Path for Backend Integration (Phase 2)

1. Replace `src/data/products.json` reads inside `src/services/catalogueService.ts` with REST/GraphQL or headless CMS API calls while keeping the `Product` interface intact.
2. Connect `src/services/checkoutService.ts` to an authenticated order/inventory API and a PCI-compliant Indian payment gateway (e.g., Razorpay/Cashfree) on the server side.
3. Replace `src/services/analyticsService.ts` stub calls with consent-gated analytics tracking.
4. Complete legal review of `src/data/content.ts` policy templates and verify all food packaging labels, net weights, and FSSAI registration details.
