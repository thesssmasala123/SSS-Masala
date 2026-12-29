import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import * as notificationSound from '../src/utils/notificationSound';
import App from '../src/App';

function renderAt(initialRoute: string) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <App />
    </MemoryRouter>,
  );
}

describe('Superadmin Console & Role-Based Authentication Flows', () => {
  it('removes public customer signup, places Superadmin button beside Cart, and lets Superadmin add products', async () => {
    const user = userEvent.setup();

    // Header exposes icon-only Login beside Cart without public Customer Sign Up or visible Superadmin label
    renderAt('/');
    const header = screen.getByRole('banner');
    expect(within(header).queryByText(/Superadmin/i)).not.toBeInTheDocument();
    const loginLink = within(header).getByRole('link', { name: /^Login$/i });
    expect(loginLink).toBeInTheDocument();
    await user.click(loginLink);

    expect(
      await screen.findByRole('heading', { name: /Welcome Back/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Customer Sign Up/i })).not.toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: /Create Initial Owner Account/i }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Owner Rao');
    await user.type(screen.getByLabelText(/^Email$/i), 'owner@sssmasala.in');
    await user.type(screen.getByLabelText(/Password/i), 'OwnerPass123!');
    await user.click(screen.getByRole('button', { name: /Create Superadmin Account/i }));

    expect(
      await screen.findByRole('heading', { name: /Store Admin/i }),
    ).toBeInTheDocument();

    // Superadmin Orders & Website tabs are accessible
    expect(screen.getByRole('tab', { name: /Orders/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Website & Team/i })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Products 17/i }));
    await user.click(screen.getByRole('tab', { name: /Add Products/i }));
    await user.click(screen.getByRole('button', { name: /Load 2 Sample Products/i }));
    await user.click(screen.getByRole('button', { name: /Publish 2 Product\(s\) to Store/i }));
    expect(
      await screen.findByText(/Published 2 new product\(s\) with variants/i),
    ).toBeInTheDocument();

    // Update Website Branding via Website & Team tab
    await user.click(screen.getByRole('tab', { name: /Website & Team/i }));
    const brandInput = screen.getByLabelText(/Store Brand Name/i);
    await user.clear(brandInput);
    await user.type(brandInput, 'SSS Heritage Masala');
    await user.click(screen.getByRole('button', { name: /Save Website Settings/i }));
    expect(await screen.findByText(/Published website settings live/i)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /View Live Storefront/i }));
    expect(screen.getByRole('heading', { name: /All Products \(19\)/i })).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('SSS Heritage Masala')).toBeInTheDocument();

    const main = screen.getByRole('main');
    const garamLink = within(main).getByRole('link', { name: 'Garam Masala Powder' });
    const garamCard = garamLink.closest('article')!;
    await user.click(
      within(garamCard).getByRole('button', { name: '250 g' }),
    );
    expect(within(garamCard).getByText('₹320')).toBeInTheDocument();
  });

  it('allows Superadmin to import CSV, apply bulk variants, and edit product name, prices & details', async () => {
    const user = userEvent.setup();
    renderAt('/admin');

    expect(
      await screen.findByRole('heading', { name: /Welcome Back/i }),
    ).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: /Create Initial Owner Account/i }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Owner Rao');
    await user.type(screen.getByLabelText(/^Email$/i), 'owner@sssmasala.in');
    await user.type(screen.getByLabelText(/Password/i), 'OwnerPass123!');
    await user.click(screen.getByRole('button', { name: /Create Superadmin Account/i }));

    expect(
      await screen.findByRole('heading', { name: /Store Admin/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Products 17/i }));
    await user.click(screen.getByRole('tab', { name: /CSV Import/i }));
    await user.click(screen.getByRole('button', { name: /Fill Example CSV/i }));
    expect(screen.getByText(/3 valid row\(s\) detected/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Import 3 Valid Product\(s\)/i }));
    expect(await screen.findByText(/Imported 3 product\(s\) from CSV/i)).toBeInTheDocument();

    // CSV import automatically returns to Catalog (20) list
    expect(screen.getByRole('tab', { name: /Catalog \(20\)/i })).toBeInTheDocument();

    // Edit an existing product via the official Edit Product modal dialog
    await user.click(screen.getByRole('button', { name: 'Edit Chilli Powder' }));
    const editDialog = screen.getByRole('region', { name: /Edit Product Chilli Powder/i });

    const nameInput = within(editDialog).getByLabelText(/Product Name \*/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Guntur Royal Chilli Powder');

    // Verify Category dropdown works cleanly inside the modal
    const categorySelect = within(editDialog).getByLabelText(/Category \*/i);
    await user.selectOptions(categorySelect, 'masalas');
    await user.selectOptions(categorySelect, 'spice-powders');

    const descInput = within(editDialog).getByLabelText(/Product Description \*/i);
    await user.clear(descInput);
    await user.type(descInput, 'Sun-dried Guntur chilli powder freshly ground to order.');

    const firstPriceInput = within(editDialog).getByLabelText(
      /Chilli Powder variant 1 selling price/i,
    );
    await user.clear(firstPriceInput);
    await user.type(firstPriceInput, '199');

    await user.click(within(editDialog).getByRole('button', { name: /Save Product Changes/i }));
    expect(await screen.findByText(/Saved changes to "Guntur Royal Chilli Powder"/i)).toBeInTheDocument();

    // Even when signed in as Superadmin, clicking the header user icon opens My Account (not Store Admin)
    await user.click(screen.getByRole('link', { name: /My Account/i }));
    expect(await screen.findByRole('heading', { name: /Owner Rao/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open Store Admin/i })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Open Store Admin/i }));
    expect(await screen.findByRole('heading', { name: /Store Admin/i })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Products 20/i }));

    // Open collapsible Bulk Pack / Price Tool and apply variants across selected products
    await user.click(screen.getByRole('button', { name: /Bulk Pack \/ Price Tool/i }));
    await user.click(screen.getByRole('checkbox', { name: /Select Guntur Royal Chilli Powder/i }));
    await user.click(screen.getByRole('checkbox', { name: /Select Turmeric Powder/i }));

    await user.click(screen.getByRole('button', { name: /Apply Variants to 2 Selected/i }));
    expect(
      await screen.findByText(/Applied 1 variant\(s\) to 2 product\(s\)/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /View Live Storefront/i }));
    expect(screen.getByRole('heading', { name: /All Products \(20\)/i })).toBeInTheDocument();
    const mirchiCard = screen
      .getByRole('link', { name: 'Guntur Royal Chilli Powder' })
      .closest('article')!;
    expect(within(mirchiCard).getByText('₹199')).toBeInTheDocument();
    expect(within(mirchiCard).getByRole('button', { name: '1 kg Bulk Pack' })).toBeInTheDocument();
  });

  it('enforces e-commerce route redirects and blocks customer accounts from signing into the admin portal', async () => {
    const user = userEvent.setup();

    // /category redirects cleanly to /shop
    renderAt('/category');
    expect(await screen.findByRole('heading', { name: /Shop All Products/i })).toBeInTheDocument();
    cleanup();

    // /register redirects cleanly to /login
    renderAt('/register');
    expect(
      await screen.findByRole('heading', { name: /Welcome Back/i }),
    ).toBeInTheDocument();
    cleanup();

    // Create a customer via API mock, then attempt to sign into /login?redirect=/admin -> blocked (403)
    await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Customer Only',
        email: 'customer-only@example.com',
        password: 'Password123',
      }),
    });
    await fetch('/api/auth/logout', { method: 'POST' });

    renderAt('/login?redirect=%2Fadmin');
    expect(
      await screen.findByRole('heading', { name: /Welcome Back/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Sign up$/i })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Email$/i), 'customer-only@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'Password123');
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));

    expect(
      await screen.findByText(/Access denied\. Only Superadmin or Shop Staff accounts may sign in here/i),
    ).toBeInTheDocument();
  });

  it('opens split Welcome Back login & Sign up registration flow from header user icon', async () => {
    const user = userEvent.setup();
    renderAt('/');

    const header = screen.getByRole('banner');
    await user.click(within(header).getByRole('link', { name: /^Login$/i }));

    expect(
      await screen.findByRole('heading', { name: /Welcome Back/i }),
    ).toBeInTheDocument();
    const scene = screen.getByLabelText(/Interactive 3D SSS Masala mascot scene/i);
    expect(scene).toHaveAttribute('data-mood', 'idle');

    await user.click(screen.getByLabelText(/^Email$/i));
    expect(scene).toHaveAttribute('data-mood', 'looking');

    await user.click(screen.getByLabelText(/Password/i));
    expect(scene).toHaveAttribute('data-mood', 'privacy');

    const pwInput = screen.getByLabelText(/Password/i) as HTMLInputElement;
    expect(pwInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /Show entered characters/i }));
    expect(pwInput).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: /Hide entered characters/i }));
    expect(pwInput).toHaveAttribute('type', 'password');

    const signUpSwitch = screen.getByRole('button', { name: /^Sign up$/i });
    await user.click(signUpSwitch);

    expect(screen.getByRole('heading', { name: /Create Account/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Full Name/i), 'Priya Sharma');
    await user.type(screen.getByLabelText(/^Email$/i), 'priya@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'PriyaPass123');
    await user.click(screen.getByRole('button', { name: /^Sign Up$/i }));

    expect(await screen.findByRole('heading', { name: /Priya Sharma/i })).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByRole('link', { name: /My Account/i })).toHaveAttribute(
      'href',
      '/account',
    );
  });

  it('hides public admin login links and opens Store Admin only when valid admin credentials sign in', async () => {
    const user = userEvent.setup();

    // Seed an existing store owner directly via setup-owner endpoint, then log out
    await fetch('/api/auth/setup-owner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Owner Rao',
        email: 'owner@sssmasala.in',
        password: 'OwnerPass123!',
      }),
    });
    await fetch('/api/auth/logout', { method: 'POST' });

    renderAt('/login');
    expect(
      await screen.findByRole('heading', { name: /Welcome Back/i }),
    ).toBeInTheDocument();

    // No public Admin Portal or Staff & Owner Portal links visible
    expect(screen.queryByRole('link', { name: /Admin Portal/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Store Owner or Staff/i)).not.toBeInTheDocument();
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).queryByRole('link', { name: /Staff & Owner Portal/i })).not.toBeInTheDocument();

    // Wrong password cannot open Store Admin
    await user.type(screen.getByLabelText(/^Email$/i), 'owner@sssmasala.in');
    await user.type(screen.getByLabelText(/Password/i), 'WrongPassword');
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));
    expect(await screen.findByText(/Invalid email or password/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Store Admin/i })).not.toBeInTheDocument();

    // Correct admin password validates and opens Admin Dashboard automatically
    const pwField = screen.getByLabelText(/Password/i);
    await user.clear(pwField);
    await user.type(pwField, 'OwnerPass123!');
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));

    expect(
      await screen.findByRole('heading', { name: /Store Admin/i }),
    ).toBeInTheDocument();
  });

  it('plays sound alert and separates customer phone & delivery address in Order Notifications', async () => {
    const user = userEvent.setup();
    const soundSpy = vi.spyOn(notificationSound, 'playOrderReceivedSound');

    await fetch('/api/auth/setup-owner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Owner Rao',
        email: 'owner@sssmasala.in',
        password: 'OwnerPass123!',
      }),
    });

    renderAt('/admin');
    expect(
      await screen.findByRole('heading', { name: /Store Admin/i }),
    ).toBeInTheDocument();

    const notifTab = screen.getByRole('tab', { name: /Notifications/i });
    await user.click(notifTab);
    expect(
      await screen.findByRole('heading', { name: /Order Received Notifications/i }),
    ).toBeInTheDocument();

    // Place a customer order while Admin dashboard is open
    await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: {
          fullName: 'Suresh Kumar',
          email: 'suresh@example.com',
          phone: '9876543210',
          address: '42 Kagithalapenta Road',
          city: 'Kadapa',
          state: 'Andhra Pradesh',
          postalCode: '516003',
        },
        paymentMethod: 'cod',
        items: [{ productId: 'PWD-001', variantLabel: '250 g', quantity: 1 }],
      }),
    });

    await user.click(screen.getByRole('button', { name: /Check Now/i }));

    expect(
      await screen.findByRole('status', { name: /New order received alert/i }),
    ).toBeInTheDocument();
    expect(soundSpy).toHaveBeenCalled();

    const alertBanner = screen.getByRole('status', { name: /New order received alert/i });
    expect(within(alertBanner).getByText('9876543210')).toBeInTheDocument();
    expect(within(alertBanner).getByText(/42 Kagithalapenta Road/i)).toBeInTheDocument();

    // Check separate Customer, Phone Number, and Delivery Address cards in Notifications list
    const notifSection = screen.getByRole('region', { name: /Order received notifications/i });
    expect(within(notifSection).getByText('Suresh Kumar')).toBeInTheDocument();
    expect(within(notifSection).getByRole('link', { name: /Call Customer/i })).toHaveAttribute(
      'href',
      'tel:9876543210',
    );
    expect(within(notifSection).getByText('42 Kagithalapenta Road')).toBeInTheDocument();
    expect(within(notifSection).getByText(/Kadapa, Andhra Pradesh - 516003/i)).toBeInTheDocument();

    // Also verify Orders table has dedicated Phone Number, Delivery Address, and Expected Delivery columns
    await user.click(screen.getByRole('tab', { name: /Orders/i }));
    expect(screen.getByRole('columnheader', { name: /Phone Number/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Delivery Address/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Expected Delivery/i })).toBeInTheDocument();

    const dateInput = screen.getByLabelText(/Expected delivery date for ORD-SSS-/i);
    await user.clear(dateInput);
    await user.type(dateInput, '2026-12-30');
    const timeInput = screen.getByLabelText(/Expected delivery time for ORD-SSS-/i);
    await user.clear(timeInput);
    await user.type(timeInput, '14:30');
    const saveDateBtn = screen.getByRole('button', {
      name: /Save expected delivery for ORD-SSS-/i,
    });
    expect(saveDateBtn).toHaveTextContent('Save');
    await user.click(saveDateBtn);

    expect(await screen.findByText(/Expected delivery saved for ORD-SSS-/i)).toBeInTheDocument();
    expect(saveDateBtn).toHaveTextContent('Saved ✓');
    expect(screen.getByText(/Customer sees: .*30 Dec,? 2026 • 2:30 PM/i)).toBeInTheDocument();

    soundSpy.mockRestore();
  });

  it('toggles Out of Stock ON/OFF beside Edit button in Admin Catalog and enforces on storefront', async () => {
    const user = userEvent.setup();

    await fetch('/api/auth/setup-owner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Owner Rao',
        email: 'owner@sssmasala.in',
        password: 'OwnerPass123!',
      }),
    });

    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: /Store Admin/i })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Products/i }));

    const toggleBtn = await screen.findByRole('switch', {
      name: /Out of stock toggle for Chilli Powder/i,
    });
    expect(toggleBtn).toHaveAttribute('aria-checked', 'false');
    expect(toggleBtn).toHaveTextContent(/OFF/i);

    await user.click(toggleBtn);
    await waitFor(() => {
      expect(toggleBtn).toHaveAttribute('aria-checked', 'true');
    });
    expect(toggleBtn).toHaveTextContent(/ON/i);
    expect(screen.queryByText(/Chilli Powder" marked as Out of Stock/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Chilli Powder marked Out of Stock/i)).not.toBeInTheDocument();

    cleanup();

    // Customer visiting the product page sees Out of Stock and cannot Add to Cart
    renderAt('/product/mirchi-powder');
    expect(await screen.findByRole('heading', { name: /Chilli Powder/i })).toBeInTheDocument();
    const outBtn = screen.getByRole('button', { name: /Out of Stock/i });
    expect(outBtn).toBeDisabled();
  });

  it('shows in-modal validation error and reflects updated pack prices across Product Detail and Cart', async () => {
    const user = userEvent.setup();

    await fetch('/api/auth/setup-owner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Owner Rao',
        email: 'owner@sssmasala.in',
        password: 'OwnerPass123!',
      }),
    });

    // Customer adds Chilli Powder 250 g (default ₹150) to Cart first
    renderAt('/product/mirchi-powder');
    expect(await screen.findByRole('heading', { name: /Chilli Powder/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add to Cart/i }));
    cleanup();

    // Admin opens Edit modal on Chilli Powder
    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: /Store Admin/i })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Products/i }));
    await user.click(await screen.findByRole('button', { name: 'Edit Chilli Powder' }));

    const editDialog = screen.getByRole('region', { name: /Edit Product Chilli Powder/i });
    const nameInput = within(editDialog).getByLabelText(/Product Name \*/i);
    await user.clear(nameInput);
    await user.click(within(editDialog).getByRole('button', { name: /Save Product Changes/i }));
    expect(within(editDialog).getByRole('alert')).toHaveTextContent(/Product name cannot be empty/i);

    await user.type(nameInput, 'Chilli Powder');
    const firstPriceInput = within(editDialog).getByLabelText(
      /Chilli Powder variant 1 selling price/i,
    );
    await user.clear(firstPriceInput);
    await user.type(firstPriceInput, '220');
    await user.click(within(editDialog).getByRole('button', { name: /Save Product Changes/i }));

    expect(await screen.findByText(/Saved changes to "Chilli Powder"/i)).toBeInTheDocument();
    cleanup();

    // Product detail page & Cart page both reflect the updated ₹220 price automatically
    renderAt('/product/mirchi-powder');
    expect(await screen.findByText('₹220')).toBeInTheDocument();
    cleanup();

    renderAt('/cart');
    expect(await screen.findByRole('heading', { name: /Shopping Cart/i })).toBeInTheDocument();
    expect(screen.getByText(/Unit price: ₹220/i)).toBeInTheDocument();
  });

  it('allows uploading a product photo from device gallery in Edit Product', async () => {
    const user = userEvent.setup();
    await fetch('/api/auth/setup-owner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Owner Rao',
        email: 'owner@sssmasala.in',
        password: 'OwnerPass123!',
      }),
    });

    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: /Store Admin/i })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Products/i }));
    await user.click(await screen.findByRole('button', { name: 'Edit Chilli Powder' }));

    const editDialog = screen.getByRole('region', { name: /Edit Product Chilli Powder/i });
    const galleryInput = within(editDialog).getByLabelText(
      /Upload gallery image for Custom image URL for Chilli Powder/i,
    ) as HTMLInputElement;

    const svgFile = new File(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'], 'gallery-spice.svg', {
      type: 'image/svg+xml',
    });
    await user.upload(galleryInput, svgFile);

    expect(await within(editDialog).findByText(/Gallery photo selected/i)).toBeInTheDocument();
    await user.click(within(editDialog).getByRole('button', { name: /Save Product Changes/i }));
    expect(await screen.findByText(/Saved changes to "Chilli Powder"/i)).toBeInTheDocument();
  });

  it('allows creating a custom category name inside Add New Products and shows it across navigation', async () => {
    const user = userEvent.setup();
    await fetch('/api/auth/setup-owner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Owner Rao',
        email: 'owner@sssmasala.in',
        password: 'OwnerPass123!',
      }),
    });

    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: /Store Admin/i })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Products/i }));
    await user.click(screen.getByRole('tab', { name: /Add Products/i }));

    await user.selectOptions(screen.getByLabelText(/Category \*/i), '__new_category__');
    await user.type(screen.getByLabelText(/New category name/i), 'Dry Fruits & Nuts');
    await user.click(screen.getByRole('button', { name: /^Create$/i }));

    expect(await screen.findByRole('option', { name: 'Dry Fruits & Nuts' })).toBeInTheDocument();
    const catSelect = screen.getByLabelText(/Category \*/i) as HTMLSelectElement;
    expect(catSelect.value).toBe('dry-fruits-nuts');

    cleanup();
    renderAt('/');
    expect(await screen.findByRole('tab', { name: 'Dry Fruits & Nuts' })).toBeInTheDocument();

    // Admin deletes the custom category anytime via Products -> Categories
    cleanup();
    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: /Store Admin/i })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Products/i }));
    await user.click(screen.getByRole('tab', { name: /Categories \(5\)/i }));
    await user.click(screen.getByRole('button', { name: 'Delete category Dry Fruits & Nuts' }));

    expect(await screen.findByText(/^Deleted category "Dry Fruits & Nuts"\.$/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete category Dry Fruits & Nuts' })).not.toBeInTheDocument();
  });

  it('allows Admin to attach multiple product images from dropdown and device gallery and shows carousel on ProductDetailPage', async () => {
    const user = userEvent.setup();
    await fetch('/api/auth/setup-owner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Owner Rao',
        email: 'owner@sssmasala.in',
        password: 'OwnerPass123!',
      }),
    });

    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: /Store Admin/i })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Products/i }));
    await user.click(screen.getByRole('tab', { name: /Add Products/i }));

    await user.type(screen.getByLabelText(/Product Name \*/i), 'Royal Garam Mix');
    const priceInputs = screen.getAllByPlaceholderText(/Price ₹/i);
    await user.type(priceInputs[0], '180');
    await user.type(priceInputs[1], '340');

    // Starts with 0 pre-filled cover images so admin decides which photos to add & set as Cover
    expect(screen.getByText(/Attached Photos \(0\/12\)/i)).toBeInTheDocument();

    // Open visual store photo picker and select 2 photos
    await user.click(screen.getByRole('button', { name: /Browse Store Photos/i }));
    const picker = screen.getByRole('region', {
      name: /Store photos picker for Row 1 custom image URL/i,
    });
    await user.click(within(picker).getByRole('button', { name: /Coriander Powder/i }));
    await user.click(within(picker).getByRole('button', { name: /Sambar Powder/i }));

    // Append 2 more images from device Gallery picker
    const appendGalleryInput = screen.getByLabelText(
      /Add additional gallery images for Row 1 custom image URL/i,
    ) as HTMLInputElement;
    const svgA = new File(['<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"></svg>'], 'mix-a.svg', {
      type: 'image/svg+xml',
    });
    const svgB = new File(['<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"></svg>'], 'mix-b.svg', {
      type: 'image/svg+xml',
    });
    await user.upload(appendGalleryInput, [svgA, svgB]);

    expect(await screen.findByText(/Attached Photos \(4\/12\)/i)).toBeInTheDocument();

    // Admin explicitly chooses the second photo to become the Cover photo
    const makeCoverButtons = screen.getAllByRole('button', { name: /Make Cover/i });
    await user.click(makeCoverButtons[0]);

    await user.click(screen.getByRole('button', { name: /Publish 1 Product\(s\) to Store/i }));
    expect(await screen.findByText(/Published 1 new product\(s\)/i)).toBeInTheDocument();

    cleanup();
    renderAt('/product/royal-garam-mix');
    expect(await screen.findByRole('heading', { level: 1, name: 'Royal Garam Mix' })).toBeInTheDocument();
    const galleryGroup = screen.getByRole('group', { name: /Product gallery images/i });
    expect(within(galleryGroup).getAllByRole('button')).toHaveLength(4);
  });
});
