import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../src/App';

function renderAt(initialRoute: string) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <App />
    </MemoryRouter>,
  );
}

describe('Storefront End-to-End Shopping Flow', () => {
  it('renders home page hero copy, category navigation, all 17 products, and allows navigation to shop', async () => {
    const user = userEvent.setup();
    renderAt('/');

    expect(
      screen.getByRole('heading', { name: /Bring Home the Taste of Tradition/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /All Products \(17\)/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Chilli Powder' }).length).toBeGreaterThanOrEqual(
      1,
    );
    expect(screen.getByRole('link', { name: 'Chicken Pickle' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Filter & Browse Shop/i }));
    expect(screen.getByRole('heading', { name: /Shop All Products/i })).toBeInTheDocument();
  });

  it('supports live search from header and empty-state reset on Shop page', async () => {
    const user = userEvent.setup();
    renderAt('/shop');

    const banner = screen.getByRole('banner');
    const main = screen.getByRole('main');
    expect(within(main).queryByRole('search')).not.toBeInTheDocument();

    const searchInput = within(banner).getAllByLabelText(/Search products/i)[0];
    await user.type(searchInput, 'unmatched-spice-xyz');
    expect(screen.getByText(/No matching products found/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Clear All Filters & Search/i }));
    expect(within(main).queryByText(/Showing \d+ of \d+/i)).not.toBeInTheDocument();
    expect(within(main).getByRole('link', { name: 'Chilli Powder' })).toBeInTheDocument();
    expect(within(main).getByRole('button', { name: /Load More Products/i })).toBeInTheDocument();
  });

  it('supports adding, updating, persisting, and removing cart items', async () => {
    const user = userEvent.setup();
    renderAt('/product/mirchi-powder');

    expect(screen.getByRole('heading', { name: /Chilli Powder/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add to Cart/i }));
    expect(screen.queryByText(/Added .* to cart/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Open cart \(1 items\)/i }));
    const drawer = screen.getByRole('dialog', { name: /Shopping cart drawer/i });
    await user.click(within(drawer).getByRole('link', { name: /View Cart/i }));
    expect(screen.getByRole('heading', { name: /Shopping Cart \(1\)/i })).toBeInTheDocument();

    const increaseBtn = screen.getByRole('button', {
      name: /Increase quantity of Chilli Powder/i,
    });
    await user.click(increaseBtn);
    expect(screen.getByRole('heading', { name: /Shopping Cart \(2\)/i })).toBeInTheDocument();
    expect(screen.getAllByText('₹300').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('₹349')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /Remove Chilli Powder .* from cart/i }),
    );
    expect(screen.getByText(/Your cart is currently empty/i)).toBeInTheDocument();
  });

  it('recovers gracefully from corrupted localStorage cart data', () => {
    window.localStorage.setItem('sss_masala_demo_cart_v1', '{invalid-json');
    renderAt('/cart');
    expect(screen.getByText(/Your cart is currently empty/i)).toBeInTheDocument();
  });

  it('toggles wishlist items and manages saved items on the dedicated Wishlist page', async () => {
    const user = userEvent.setup();
    renderAt('/product/dosa-batter');

    const saveBtn = screen.getByRole('button', { name: /^Save$/i });
    await user.click(saveBtn);
    expect(screen.getByRole('button', { name: /^Saved$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Saved .* to wishlist/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Saved wishlist \(1 items\)/i }));
    const main = screen.getByRole('main');
    expect(within(main).getByRole('heading', { name: /Saved Wishlist/i })).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: 'Dosa Batter' })).toBeInTheDocument();
    expect(within(main).queryByText(/Filter by category/i)).not.toBeInTheDocument();

    await user.click(within(main).getByRole('button', { name: /Clear Wishlist/i }));
    expect(within(main).getByText(/Your wishlist is empty/i)).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: /Explore Products/i })).toBeInTheDocument();
  });

  it('requires login or sign up before checkout, submits COD checkout, and tracks order items in Account', async () => {
    const user = userEvent.setup();
    renderAt('/product/chicken-pickle');

    await user.click(screen.getByRole('button', { name: /Add to Cart/i }));
    expect(screen.queryByText(/Added .* to cart/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Open cart \(1 items\)/i }));
    const drawer = screen.getByRole('dialog', { name: /Shopping cart drawer/i });
    await user.click(within(drawer).getByRole('link', { name: /View Cart/i }));
    await user.click(screen.getByRole('link', { name: /Proceed to Checkout/i }));

    // Unauthenticated shoppers are prompted to sign in or sign up before checkout
    expect(
      await screen.findByText(/Login or Sign Up Required to Place Order/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create a new account/i }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Kavya Reddy');
    await user.type(screen.getByLabelText(/^Email$/i), 'kavya@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'KavyaPass123!');
    await user.click(screen.getByRole('button', { name: /^Sign Up$/i }));

    // Automatically returns to checkout once authenticated
    expect(
      await screen.findByText(/Cash on Delivery & Order Enquiry — No Online Payment Gateway/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Signed in as/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Full Name/i)).toHaveValue('');
    expect(screen.getByLabelText(/Email Address/i)).toHaveValue('');
    expect(screen.getByRole('link', { name: /MS Cure Chain/i })).toHaveAttribute(
      'href',
      'https://www.mscurechain.com',
    );
    expect(screen.queryByLabelText(/card|cvv|upi/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Place Order/i }));
    expect(screen.getByText(/Please check highlighted fields/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Full Name/i), 'Kavya Reddy');
    await user.type(screen.getByLabelText(/Email Address/i), 'kavya@example.com');
    await user.type(screen.getByLabelText(/Street Address/i), '42 Banjara Hills');
    await user.type(screen.getByLabelText(/City/i), 'Hyderabad');
    await user.selectOptions(screen.getByLabelText(/State/i), 'Telangana');
    await user.type(screen.getByLabelText(/PIN Code/i), '500034');

    await user.click(screen.getByRole('button', { name: /Place Order/i }));

    expect(
      await screen.findByText(/Order Recorded — Confirmation Summary/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Thank you, Kavya Reddy/i })).toBeInTheDocument();
    expect(screen.getByText(/ORD-SSS-/i)).toBeInTheDocument();

    const main = screen.getByRole('main');
    expect(within(main).getByText(/Chicken Pickle/i)).toBeInTheDocument();

    // Navigate from Order Confirmation to track order items in My Account
    await user.click(screen.getByRole('link', { name: /Track My Orders/i }));
    expect(await screen.findByRole('heading', { name: /My Orders \(1\)/i })).toBeInTheDocument();
    expect(screen.getByText(/ORD-SSS-/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Chicken Pickle/i })).toBeInTheDocument();
    expect(screen.getByText('Received')).toBeInTheDocument();
    expect(screen.getByText('Delivered')).toBeInTheDocument();
  });

  it('opens the Sort by dropdown with all options and updates sort selection on Category page', async () => {
    const user = userEvent.setup();
    renderAt('/category/spice-powders');

    const sortTrigger = screen.getByLabelText(/Sort by/i);
    expect(sortTrigger).toHaveTextContent('Featured');

    await user.click(sortTrigger);
    const listbox = screen.getByRole('listbox', { name: /Sort by/i });
    expect(within(listbox).getByRole('option', { name: 'Featured' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Price: Low to High' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Price: High to Low' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Name: A to Z' })).toBeInTheDocument();

    await user.click(within(listbox).getByRole('option', { name: 'Price: Low to High' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(sortTrigger).toHaveTextContent('Price: Low to High');
  });

  it('renders no toolbar bar or duplicate search bar on Shop page and filters exact matches from header', async () => {
    const user = userEvent.setup();
    renderAt('/shop?q=chilli');

    const banner = screen.getByRole('banner');
    const main = screen.getByRole('main');

    expect(within(main).queryByLabelText(/Search products/i)).not.toBeInTheDocument();
    expect(within(main).queryByLabelText(/Sort by/i)).not.toBeInTheDocument();
    expect(within(main).queryByText(/Showing \d+ of \d+/i)).not.toBeInTheDocument();

    const headerSearch = within(banner).getAllByLabelText(/Search products/i)[0] as HTMLInputElement;
    expect(headerSearch).toHaveAttribute('type', 'text');
    expect(headerSearch.value).toBe('chilli');

    const clearButtons = within(banner).getAllByRole('button', { name: /Clear search/i });
    expect(clearButtons.length).toBeGreaterThanOrEqual(1);

    await user.click(clearButtons[0]);
    expect(headerSearch.value).toBe('');
    expect(within(main).getByRole('button', { name: /Load More Products/i })).toBeInTheDocument();

    await user.type(headerSearch, 'chicken');
    await user.click(within(banner).getAllByRole('button', { name: /^Go$/i })[0]);
    expect(within(main).getByRole('link', { name: 'Chicken Pickle' })).toBeInTheDocument();

    await user.clear(headerSearch);
    await user.type(headerSearch, 'chilli powder');
    expect(within(main).getByRole('link', { name: 'Chilli Powder' })).toBeInTheDocument();
    expect(within(main).queryByRole('link', { name: 'Mango Pickle' })).not.toBeInTheDocument();
  });

  it('shows live search suggestions and navigates from non-shop pages like About, Category, and Product', async () => {
    const user = userEvent.setup();
    renderAt('/about');

    const banner = screen.getByRole('banner');
    const searchInput = within(banner).getAllByLabelText(/Search products/i)[0] as HTMLInputElement;

    // Live predictive dropdown opens immediately while typing on /about
    await user.type(searchInput, 'chilli');
    const dropdown = within(banner).getByRole('region', { name: /Live search results/i });
    const chilliResult = within(dropdown).getByRole('link', { name: /Chilli Powder/i });
    expect(chilliResult).toBeInTheDocument();

    // Selecting a live suggestion navigates straight to the product detail page
    await user.click(chilliResult);
    expect(screen.getByRole('heading', { name: /Chilli Powder/i })).toBeInTheDocument();
    expect(
      within(banner).queryByRole('region', { name: /Live search results/i }),
    ).not.toBeInTheDocument();

    // Typing an unmatched query shows empty message and clears cleanly
    await user.type(searchInput, 'nonexistent-xyz');
    expect(
      within(banner).getByText(/No matching products found for “nonexistent-xyz”/i),
    ).toBeInTheDocument();
    await user.click(within(banner).getAllByRole('button', { name: /Clear search/i })[0]);
    expect(searchInput.value).toBe('');
    expect(
      within(banner).queryByRole('region', { name: /Live search results/i }),
    ).not.toBeInTheDocument();

    // Submitting via Go from a product page navigates directly to filtered Shop page
    await user.type(searchInput, 'chicken');
    await user.click(within(banner).getAllByRole('button', { name: /^Go$/i })[0]);
    const main = screen.getByRole('main');
    expect(within(main).getByRole('heading', { name: /Shop All Products/i })).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: 'Chicken Pickle' })).toBeInTheDocument();
  });

  it('provides live WhatsApp links on floating chat, product detail, cart, and order confirmation', async () => {
    const user = userEvent.setup();
    renderAt('/product/mirchi-powder');

    const floatingWa = screen.getByRole('link', { name: /Chat with us on WhatsApp/i });
    expect(floatingWa).toHaveTextContent('');
    expect(floatingWa).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/917075327173?text='),
    );

    const productWa = screen.getByRole('link', { name: /Order on WhatsApp/i });
    expect(decodeURIComponent(productWa.getAttribute('href') ?? '')).toContain('Chilli Powder');

    await user.click(screen.getByRole('button', { name: /Add to Cart/i }));
    await user.click(screen.getByRole('button', { name: /Open cart \(1 items\)/i }));

    const drawer = screen.getByRole('dialog', { name: /Shopping cart drawer/i });
    const drawerWa = within(drawer).getByRole('link', { name: /Order via WhatsApp/i });
    expect(decodeURIComponent(drawerWa.getAttribute('href') ?? '')).toContain('Subtotal: ₹150');

    await user.click(within(drawer).getByRole('link', { name: /View Cart/i }));
    expect(screen.getByRole('link', { name: /Order via WhatsApp/i })).toBeInTheDocument();
  });
});
