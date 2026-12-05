# Storefront Visual & Font Assets (`ASSETS.md`)

This document tracks the visual and typography assets bundled in the **SSS Masala & Pickles** Version 1 static prototype, in accordance with PRD Sections 15 and 20.

## 1. Image Assets (`public/images/`)

All 34 visual assets are locally hosted `.jpg` files optimised for fast static delivery (`<= 800px` wide for product and category cards at 4:3 aspect ratio; `1376x768` at quality `82` for hero/editorial banners).

- **Hero & Editorial Banners (`public/images/hero/`):**
  - `pantry-hero.jpg` — Primary hero tabletop scene
  - `spice-craft.jpg` — Stone mortar & whole spices brand craft image
  - `combo-offers.jpg` — Curated gift bundle showcase
- **Category Covers (`public/images/categories/`):**
  - `masalas.jpg`, `spice-powders.jpg`, `whole-spices.jpg`, `pickles.jpg`, `combo-packs.jpg`
- **Product Catalogue Photos (`public/images/products/`):**
  - 26 product images matching `src/data/products.json` (`garam-masala.jpg` through `pickle-tasting-pack.jpg`).

### Origin & Replacement Guidance
- **Prototype origin:** Generated exclusively for this static demonstration using bespoke AI studio food photography generation and macro editorial crops (zero external marketplace scraping, zero copyrighted third-party photos).
- **Pre-launch requirement:** Before commercial launch, replace these placeholder studio photos with verified photographs of actual packed SKUs showing approved packaging, net weights, and regulatory labels (FSSAI, batch/expiry details).

## 2. Typography (`index.html` & `src/styles/tokens.css`)

- **Display Headings:** `Fraunces` (SIL Open Font License, loaded via Google Fonts with `display=swap`; fallback `'Georgia', 'Times New Roman', serif`).
- **Body & UI Controls:** `Plus Jakarta Sans` (SIL Open Font License, loaded via Google Fonts with `display=swap`; fallback `system-ui, -apple-system, sans-serif`).
- **Icons:** `lucide-react` (ISC License) + custom inline brand favicon (`public/favicon.svg`).
