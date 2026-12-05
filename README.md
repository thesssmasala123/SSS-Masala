# SSS Masala & Pickles — Full-Stack Storefront (React + Express + MongoDB Atlas)

A responsive, accessible e-commerce storefront built with **React 19 + Vite + TypeScript** and a **Node.js + Express + MongoDB Atlas** backend API.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, React Router DOM v7, Vanilla CSS Design Tokens & CSS Modules, Lucide React
- **Backend API:** Node.js, Express 4, Official MongoDB Node.js Driver (`mongodb`), `dotenv`, `cors`
- **Database:** MongoDB Atlas (`sss_masala` database: `categories`, `products`, `orders`, `enquiries` collections)
- **Testing:** Vitest, React Testing Library, Supertest

## Prerequisites

- **Node.js** `>= 20.x` (tested on `v24.18.0`)
- **npm** `>= 10.x` (tested on `11.16.0`)
- A **MongoDB Atlas** connection string in `.env` (see [.env.example](.env.example))

## Setup & Commands

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (never commit .env)
cp .env.example .env
# Edit .env with your MongoDB Atlas URI

# 3. Seed MongoDB Atlas with the 4 categories and 17 products
npm run seed

# 4. Run BOTH backend API (:4000) and Vite frontend (:5173) together
npm run dev:full

# Or run separately:
npm run server   # Express + MongoDB API on http://localhost:4000
npm run dev      # Vite frontend on http://localhost:5173 (proxies /api -> :4000)

# 5. Type-check frontend & backend
npm run typecheck

# 6. Run automated frontend & backend tests
npm test

# 7. Production build (frontend + server)
npm run build
npm run build:server
npm start
```

## API Endpoints (`server/`)

- `GET /api/health` — Reports server & MongoDB Atlas connection status
- `GET /api/categories` — Lists the 4 product categories from MongoDB (with local JSON fallback)
- `GET /api/products` — Lists all 17 products from MongoDB (with local JSON fallback)
- `GET /api/products/:slug` — Fetches single product details
- `POST /api/orders` — Validates customer details, verifies item prices server-side, saves order (`cod` or `enquiry`) in MongoDB `orders` collection, and returns `ORD-SSS-...`
- `POST /api/contact` — Validates contact fields and saves enquiry in MongoDB `enquiries` collection (`ENQ-SSS-...`)

## Project Structure

- **Store Config:** [src/config/site.ts](src/config/site.ts)
- **Catalogue Seed Source:** [src/data/categories.json](src/data/categories.json) (`4` categories) and [src/data/products.json](src/data/products.json) (`17` products)
- **Backend API:** `server/` (`app.ts`, `index.ts`, `config/env.ts`, `db/client.ts`, `db/seed.ts`, `routes/*`)
- **Asset Notes:** [ASSETS.md](ASSETS.md)
- **QA Sign-Off:** [QA_CHECKLIST.md](QA_CHECKLIST.md)
