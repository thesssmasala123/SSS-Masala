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
    ['/category/masalas', /^Masalas$/i],
    ['/category/spice-powders', /^Spice Powders$/i],
    ['/category/whole-spices', /^Whole Spices$/i],
    ['/category/pickles', /^Pickles$/i],
    ['/category/combo-packs', /^Combo Packs$/i],
    ['/product/andhra-chilli-powder', /Andhra Chilli Powder/i],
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

  it('filters pickles by flavour chip on CategoryPage', async () => {
    const user = userEvent.setup();
    renderRoute('/category/pickles');

    await user.click(screen.getByRole('button', { name: /Citrus & Tangy/i }));
    const main = screen.getByRole('main');
    expect(within(main).getByText(/Tangy Lemon Pickle/i)).toBeInTheDocument();
    expect(within(main).queryByText(/Spicy Gongura Pickle/i)).not.toBeInTheDocument();
  });

  it('updates price when switching pack size variant on ProductDetailPage', async () => {
    const user = userEvent.setup();
    renderRoute('/product/garam-masala');

    expect(screen.getByText('₹145')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /250 g — ₹320/i }));
    expect(screen.getByText('₹320')).toBeInTheDocument();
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

    await user.click(screen.getByRole('button', { name: /Submit Demo Enquiry/i }));
    expect(screen.getByText(/Please enter your name\./i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Your Name/i), 'Rohan');
    await user.type(screen.getByLabelText(/Email Address/i), 'rohan@example.com');
    await user.type(screen.getByLabelText(/Subject/i), 'Bulk pack question');
    await user.type(
      screen.getByLabelText(/Message/i),
      'Do you plan to offer 1 kg packs for sambar powder?',
    );
    await user.click(screen.getByRole('button', { name: /Submit Demo Enquiry/i }));
    expect(screen.getByText(/Demo Feedback Received/i)).toBeInTheDocument();

    renderRoute('/faq');
    const pickleBtn = screen.getByRole('button', {
      name: /What is the best way to keep traditional pickles fresh\?/i,
    });
    expect(pickleBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(pickleBtn);
    expect(pickleBtn).toHaveAttribute('aria-expanded', 'true');
  });

  it('cycles hero slides, advances dynamic spotlight across all 26 products, and switches home quick-shop tabs', async () => {
    const user = userEvent.setup();
    renderRoute('/');

    expect(screen.getByText('1 / 26')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Next featured product/i }));
    expect(screen.getByText('2 / 26')).toBeInTheDocument();

    const pauseBtn = screen.getByRole('button', { name: /Pause product slide animation/i });
    await user.click(pauseBtn);
    expect(
      screen.getByRole('button', { name: /Play product slide animation/i }),
    ).toBeInTheDocument();

    expect(screen.getByText('Slide 1 / 7')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Next product slide/i }));
    expect(screen.getByText('Slide 2 / 7')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Next hero slide/i }));
    expect(
      screen.getByRole('heading', { name: /Everyday Pantry Sets & Pickle Trios/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^Pickles$/i }));
    const main = screen.getByRole('main');
    expect(within(main).getByText(/Traditional Mango Pickle/i)).toBeInTheDocument();

    const pickleCardVariants = within(main).getByRole('group', {
      name: /Pack sizes for Traditional Mango Pickle/i,
    });
    await user.click(within(pickleCardVariants).getByRole('button', { name: '500 g Glass Jar' }));
    expect(within(main).getByText('₹360')).toBeInTheDocument();
  });
});
