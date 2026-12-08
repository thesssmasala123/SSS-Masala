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

    await user.click(screen.getByRole('link', { name: /Shop All Products/i }));
    expect(screen.getByRole('heading', { name: /Shop All Products/i })).toBeInTheDocument();
  });

  it('supports live search and empty-state reset on Shop page', async () => {
    const user = userEvent.setup();
    renderAt('/shop');

    const main = screen.getByRole('main');
    const searchInput = within(main).getByLabelText(/Search products/i);
    await user.type(searchInput, 'unmatched-spice-xyz');
    expect(screen.getByText(/No matching products found/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Clear All Filters & Search/i }));
    expect(screen.getByText(/Showing 12 of 17 products/i)).toBeInTheDocument();
  });

  it('supports adding, updating, persisting, and removing cart items', async () => {
    const user = userEvent.setup();
    renderAt('/product/mirchi-powder');

    expect(screen.getByRole('heading', { name: /Chilli Powder/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add to Cart/i }));

    const toast = screen.getByRole('status');
    await user.click(within(toast).getByRole('link', { name: /View Cart/i }));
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

  it('toggles wishlist items and filters by wishlist on Shop page', async () => {
    const user = userEvent.setup();
    renderAt('/product/dosa-batter');

    const saveBtn = screen.getByRole('button', { name: /^Save$/i });
    await user.click(saveBtn);
    expect(screen.getByRole('button', { name: /^Saved$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Saved .* to wishlist/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Saved wishlist \(1 items\)/i }));
    const main = screen.getByRole('main');
    expect(within(main).getByRole('heading', { name: /Saved Wishlist Items/i })).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: 'Dosa Batter' })).toBeInTheDocument();
  });

  it('submits Cash on Delivery / Order Enquiry checkout and renders saved confirmation', async () => {
    const user = userEvent.setup();
    renderAt('/product/chicken-pickle');

    await user.click(screen.getByRole('button', { name: /Add to Cart/i }));
    const toast = screen.getByRole('status');
    await user.click(within(toast).getByRole('link', { name: /View Cart/i }));
    await user.click(screen.getByRole('link', { name: /Proceed to Checkout/i }));

    expect(
      screen.getByText(/Cash on Delivery & Order Enquiry — No Online Payment Gateway/i),
    ).toBeInTheDocument();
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
  });

  it('opens the Sort by dropdown with all options and updates sort selection', async () => {
    const user = userEvent.setup();
    renderAt('/shop');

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

  it('syncs header search bar with Shop search bar, renders single clear button, and clears cleanly', async () => {
    const user = userEvent.setup();
    renderAt('/shop?q=chilli');

    const banner = screen.getByRole('banner');
    const main = screen.getByRole('main');

    const headerSearch = within(banner).getAllByLabelText(/Search products/i)[0] as HTMLInputElement;
    const shopSearch = within(main).getByLabelText(/Search products/i) as HTMLInputElement;

    expect(headerSearch).toHaveAttribute('type', 'text');
    expect(shopSearch).toHaveAttribute('type', 'text');
    expect(headerSearch.value).toBe('chilli');
    expect(shopSearch.value).toBe('chilli');

    expect(within(main).getAllByRole('button', { name: /Clear search/i })).toHaveLength(1);

    await user.click(within(main).getByRole('button', { name: /Clear search/i }));
    expect(shopSearch.value).toBe('');
    expect(headerSearch.value).toBe('');
    expect(screen.getByText(/Showing 12 of 17 products/i)).toBeInTheDocument();

    await user.type(headerSearch, 'chicken');
    await user.click(within(banner).getAllByRole('button', { name: /^Go$/i })[0]);
    expect(shopSearch.value).toBe('chicken');
    expect(within(main).getByRole('link', { name: 'Chicken Pickle' })).toBeInTheDocument();

    await user.clear(shopSearch);
    await user.type(shopSearch, 'chilli powder');
    expect(within(main).getByText(/Showing 1 of 1 product\b/i)).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: 'Chilli Powder' })).toBeInTheDocument();
    expect(within(main).queryByRole('link', { name: 'Mango Pickle' })).not.toBeInTheDocument();
  });
});
