# Storefront Visual & Font Assets (`ASSETS.md`)

This document tracks the visual and typography assets bundled in the **SSS Masala & Pickles** storefront (`4` categories, `17` products).

## 1. Image Assets (`public/images/`)

- **Hero & Editorial Banners (`public/images/hero/`):**
  - `pantry-hero.jpg` — Primary hero tabletop scene
  - `spice-craft.jpg` — Stone mortar & whole spices brand craft image
  - `combo-offers.jpg` — Pantry jars and spice pouches showcase
- **Product Catalogue Visuals (`public/images/products/`):**
  - **Studio Food Photography (`.jpg`):**
    `mirchi-powder.jpg`, `coriander-powder.jpg`, `turmeric-powder.jpg`, `rasam-powder.jpg`, `sambar-powder.jpg`, `biryani-masala.jpg`, `groundnut-seeds-powder.jpg`, `pappula-talimpu-powder.jpg`, `mango-pickle.jpg`, `tomato-pickle.jpg`, `lemon-pickle.jpg`, `chicken-pickle.jpg`
  - **Bespoke Vector Studio Illustrations (`.svg`):**
    `tamarind-leaves-powder.svg`, `coconut-powder.svg`, `ginger-garlic-paste.svg`, `dosa-batter.svg`, `idli-batter.svg`

### Origin & Replacement Guidance
- **Prototype origin:** Generated studio photography and bespoke vector culinary illustrations created specifically for this storefront (zero scraped marketplace images).
- **Pre-launch requirement:** Before commercial launch, replace placeholder visuals with real photography of your packed SKUs showing final packaging, net weights, and regulatory labels (FSSAI, batch/expiry details).

## 2. Typography (`index.html` & `src/styles/tokens.css`)

- **Display Headings:** `Fraunces` (SIL Open Font License, loaded via Google Fonts with `display=swap`; fallback `'Georgia', 'Times New Roman', serif`).
- **Body & UI Controls:** `Plus Jakarta Sans` (SIL Open Font License, loaded via Google Fonts with `display=swap`; fallback `system-ui, -apple-system, sans-serif`).
- **Icons:** `lucide-react` (ISC License) + custom inline brand favicon (`public/favicon.svg`).
