import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../src/App';

function renderRoute(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('Routes, Accessibility Landmarks & Interactive Controls', () => {
  it.each([
    ['/', /Bring Home the Taste of Tradition/i],
    ['/shop', /Shop All Products/i],
    ['/category/spice-powders', /^Spice Powders$/i],
    ['/category/masalas', /^Masalas & Podis$/i],
    ['/category/batters-pastes', /^Pastes & Batters$/i],
    ['/category/pickles', /^Pickles$/i],
    ['/product/mirchi-powder', /Mirchi Powder/i],
    ['/product/tamarind-leaves-powder', /Tamarind Leaves Powder/i],
    ['/product/dosa-batter', /Dosa Batter/i],
    ['/product/chicken-pickle', /Chicken Pickle/i],
    ['/product/nonexistent-product', /Sample product not available/i],
    ['/about', /About SSS Masala & Pickles/i],
    ['/contact', /^Contact Us$/i],
    ['/faq', /Frequently Asked Questions/i],
    ['/policies', /Storefront Policy Templates/i],
    ['/policies/shipping-returns', /Shipping & Returns Policy/i],
    ['/policies/privacy', /Privacy Policy/i],
    ['/policies/terms', /Terms of Use/i],
    ['/missing-route-404', /Page not found/i],
  ])('renders route %s with accessible landmark and heading', (route, headingPattern) => {
    renderRoute(route);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: headingPattern })).toBeInTheDocument();
  });

  it('filters pickles by veg vs non-veg chip on CategoryPage', async () => {
    const user = userEvent.setup();
    renderRoute('/category/pickles');

    await user.click(screen.getByRole('button', { name: /Non-Veg Pickles/i }));
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: 'Chicken Pickle' })).toBeInTheDocument();
    expect(within(main).queryByRole('link', { name: 'Mango Pickle' })).not.toBeInTheDocument();
  });

  it('updates price when switching pack size variant on ProductDetailPage', async () => {
    const user = userEvent.setup();
    renderRoute('/product/mirchi-powder');

    expect(screen.getByText('₹150')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /500 g — ₹285/i }));
    expect(screen.getByText('₹285')).toBeInTheDocument();
  });

  it('opens and closes CartDrawer and MobileMenu with accessible controls and Escape', async () => {
    const user = userEvent.setup();
    renderRoute('/');

    await user.click(screen.getByRole('button', { name: /Open cart \(0 items\)/i }));
    expect(screen.getByRole('dialog', { name: /Shopping cart drawer/i })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: /Shopping cart drawer/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Open navigation menu/i }));
    expect(screen.getByRole('dialog', { name: /Mobile navigation/i })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: /Mobile navigation/i })).not.toBeInTheDocument();
  });

  it('validates Contact form and toggles FAQ accordions', async () => {
    const user = userEvent.setup();
    renderRoute('/contact');

    await user.click(screen.getByRole('button', { name: /Send Enquiry/i }));
    expect(screen.getByText(/Please enter your name\./i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Your Name/i), 'Rohan');
    await user.type(screen.getByLabelText(/Email Address/i), 'rohan@example.com');
    await user.type(screen.getByLabelText(/Subject/i), 'Batter availability');
    await user.type(
      screen.getByLabelText(/Message/i),
      'Do you deliver fresh Dosa Batter and Chicken Pickle locally?',
    );
    await user.click(screen.getByRole('button', { name: /Send Enquiry/i }));
    expect(await screen.findByText(/Enquiry Saved/i)).toBeInTheDocument();

    renderRoute('/faq');
    const batterBtn = screen.getByRole('button', {
      name: /How should Dosa Batter, Idli Batter, and Ginger-Garlic Paste be stored\?/i,
    });
    expect(batterBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(batterBtn);
    expect(batterBtn).toHaveAttribute('aria-expanded', 'true');
  });

  it('renders editorial homepage sections, submits newsletter form, filters category tabs, and updates downside bar cart', async () => {
    const user = userEvent.setup();
    renderRoute('/');

    expect(screen.getByRole('link', { name: /Explore Our Products/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Discover Our Story/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Shop by Category/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Bestselling Products/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Honest Ingredients, Familiar Home Flavours/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Featured Collections/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Why Choose Our Products/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Customer Reviews/i })).toBeInTheDocument();

    const newsletterInput = screen.getByLabelText(/Email address for newsletter/i);
    await user.type(newsletterInput, 'chef@example.in');
    await user.click(screen.getByRole('button', { name: /Subscribe/i }));
    expect(
      screen.getByText(/chef@example\.in has been noted for seasonal kitchen notes/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^Pickles$/i }));
    const main = screen.getByRole('main');
    const collectionsSection = within(main).getByRole('region', {
      name: /Featured Collections/i,
    });
    expect(within(collectionsSection).getByRole('heading', { name: /All Products \(4\)/i })).toBeInTheDocument();
    const mangoTitleLink = within(collectionsSection).getByRole('link', { name: 'Mango Pickle' });
    expect(mangoTitleLink).toBeInTheDocument();

    const mangoCard = mangoTitleLink.closest('article');
    expect(mangoCard).not.toBeNull();
    const pickleCardVariants = within(mangoCard as HTMLElement).getByRole('group', {
      name: /Pack sizes for Mango Pickle/i,
    });
    await user.click(within(pickleCardVariants).getByRole('button', { name: '500 g Glass Jar' }));
    expect(within(mangoCard as HTMLElement).getByText('₹360')).toBeInTheDocument();

    // Adding from ProductCard switches to inline stepper and populates the downside bar cart
    await user.click(
      within(mangoCard as HTMLElement).getByRole('button', { name: /Add Mango Pickle to cart/i }),
    );
    const viewCartBtn = within(mangoCard as HTMLElement).getByRole('button', {
      name: /View Cart/i,
    });
    expect(viewCartBtn).toBeInTheDocument();
    expect(within(main).getByRole('heading', { name: /Your Cart \(1\)/i })).toBeInTheDocument();
    expect(within(main).getByLabelText(/Added products in your cart/i)).toHaveTextContent(
      'Mango Pickle',
    );
    await user.click(within(main).getByRole('button', { name: /Items \(1\)/i }));
    expect(within(main).getByText(/Added Products \(1 item\)/i)).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: /Order Now/i })).toBeInTheDocument();
    await user.click(within(main).getByRole('button', { name: /Hide Items/i }));

    await user.click(viewCartBtn);
    expect(screen.getByRole('dialog', { name: /Shopping cart drawer/i })).toBeInTheDocument();
  });
});
