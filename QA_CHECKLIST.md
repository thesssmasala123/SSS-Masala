# QA Checklist & Acceptance Sign-Off (PRD Section 17 & 20)

Every item below maps to **PRD Section 17 (Acceptance Criteria)** and **Section 12 (Non-Functional Requirements)**.

| # | PRD Criterion | Verification Method | Status |
| :---: | :--- | :--- | :---: |
| 1 | Home page loads with no missing images or visible layout breakage | Asset existence check (`Missing images: 0` across all 34 assets) + Vitest render | Verified in code/tests; Live Chrome pending |
| 2 | Every category tile opens the correct category or filtered catalogue | Vitest (`routesAndAccessibility.test.tsx`) across all 5 categories + flavour chips | Passed (Automated) |
| 3 | Product cards show correct sample name, image, price (`₹`), and pack size | `products.json` schema + Vitest rendering checks | Passed (Automated) |
| 4 | Search matches relevant product names/ingredients and shows useful empty state | Vitest (`catalogueService.test.ts` + `shoppingFlow.test.tsx`) | Passed (Automated) |
| 5 | Category and price filters can be applied and cleared | Vitest (`catalogueService.test.ts` + `shoppingFlow.test.tsx`) | Passed (Automated) |
| 6 | Sort options return products in the expected order | Vitest (`price-asc`, `price-desc`) | Passed (Automated) |
| 7 | Product detail page displays gallery, price, pack size, ingredients, storage & related items | Vitest (`shoppingFlow.test.tsx` + variant switching test) | Passed (Automated) |
| 8 | Add to Cart updates cart count and cart contents | Vitest (`shoppingFlow.test.tsx`) | Passed (Automated) |
| 9 | Quantity changes update line totals and subtotal accurately | Vitest (`shoppingFlow.test.tsx`) | Passed (Automated) |
| 10 | Removing an item updates cart; empty cart state shown when cleared | Vitest (`shoppingFlow.test.tsx`) | Passed (Automated) |
| 11 | Checkout blocks submission when required/PIN/email fields are invalid | Vitest (`validatorsAndCurrency.test.ts` + `shoppingFlow.test.tsx`) | Passed (Automated) |
| 12 | Checkout clearly communicates demo-only status and collects zero payment data | Vitest (`queryByLabelText(/card\|cvv\|upi/)` is null) | Passed (Automated) |
| 13 | Demo confirmation shows summary, reference ID, and return-to-shop links | Vitest (`shoppingFlow.test.tsx`) | Passed (Automated) |
| 14 | Navigation, forms, drawers, and cart controls are keyboard accessible with visible focus | Escape/ARIA/focus-trap tests + CSS `:focus-visible` rules | Passed (Automated); Live Chrome pending |
| 15 | Mobile (`360px`), Tablet (`768px`), and Desktop (`1280px`) layouts checked with zero overflow | Responsive CSS grid tokens (`minmax(0, 1fr)`) | Pending Live Browser Check |
| 16 | All internal links, FAQ, About, Contact, and Policy links resolve cleanly | Vitest route sweep across all 17 routes | Passed (Automated) |

> **Note on Live Browser QA:** Live Chrome DevTools testing was attempted against `http://localhost:4173/`, but Chrome remote debugging (`DevToolsActivePort`) was not enabled on the host browser. Start the preview server with `npm run preview` and inspect `360px`, `768px`, and `1280px` viewports in Chrome/Safari/Firefox/Edge for final visual sign-off.
