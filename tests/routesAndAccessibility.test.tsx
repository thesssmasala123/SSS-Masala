import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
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
    ['/product/mirchi-powder', /Chilli Powder/i],
    ['/product/tamarind-leaves-powder', /Tamarind Leaves Powder/i],
    ['/product/dosa-batter', /Dosa Batter/i],
    ['/product/chicken-pickle', /Chicken Pickle/i],
    ['/product/nonexistent-product', /Sample product not available/i],
    ['/wishlist', /Saved Wishlist/i],
    ['/about', /About THE SSS MASALA & KIRANA/i],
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
    if (route.startsWith('/product/')) {
      expect(screen.queryByText(/^Allergen Note$/i)).not.toBeInTheDocument();
    }
  });

  it('filters pickles by veg vs non-veg chip on CategoryPage', async () => {
    const user = userEvent.setup();
    renderRoute('/category/pickles');

    await user.click(screen.getByRole('button', { name: /Non-Veg Pickles/i }));
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: 'Chicken Pickle' })).toBeInTheDocument();
    expect(within(main).queryByRole('link', { name: 'Mango Pickle' })).not.toBeInTheDocument();
  });

  it('updates price dynamically when switching pack size variant or changing quantity on ProductDetailPage', async () => {
    const user = userEvent.setup();
    renderRoute('/product/mirchi-powder');

    expect(screen.getByText('₹150')).toBeInTheDocument();
    expect(screen.getByText('₹175')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Product Usage Guide/i })).toBeInTheDocument();
    expect(screen.getByText(/Ideal for Andhra curries, stir-fries, pickles/i)).toBeInTheDocument();

    const track = screen.getByTestId('product-carousel-track');
    expect(track).toHaveStyle({ transform: 'translateX(-0%)' });
    expect(screen.getByText('1 / 4')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Next image of Chilli Powder/i }));
    expect(track).toHaveStyle({ transform: 'translateX(-100%)' });
    expect(screen.getByText('2 / 4')).toBeInTheDocument();

    const thumbGroup = screen.getByRole('group', { name: /Product gallery images/i });
    const thumbButtons = within(thumbGroup).getAllByRole('button');
    expect(thumbButtons).toHaveLength(4);
    await user.click(within(thumbGroup).getByRole('button', { name: /Show image 4 of Chilli Powder/i }));
    expect(track).toHaveStyle({ transform: 'translateX(-300%)' });
    expect(screen.getByText('4 / 4')).toBeInTheDocument();
    expect(within(thumbGroup).getByRole('button', { name: /Show image 4 of Chilli Powder/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: /Increase quantity of Chilli Powder/i }));
    expect(screen.getByText('₹300')).toBeInTheDocument();
    expect(screen.getByText('₹350')).toBeInTheDocument();
    expect(screen.getByText(/• 2 × 250 g \(₹150 each\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /500 g — ₹285/i }));
    expect(screen.getByText('₹570')).toBeInTheDocument();
    expect(screen.getByText(/• 2 × 500 g \(₹285 each\)/i)).toBeInTheDocument();

    const qtyInput = screen.getByRole('spinbutton', { name: /Quantity for Chilli Powder/i });
    await user.clear(qtyInput);
    await user.type(qtyInput, '5');
    expect(qtyInput).toHaveValue('5');
    expect(screen.getByText('₹1,425')).toBeInTheDocument();
    expect(screen.getByText(/• 5 × 500 g \(₹285 each\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add to Cart/i }));
    expect(screen.queryByText(/Added .* to cart/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open cart \(5 items\)/i })).toBeInTheDocument();
  });

  it('auto-advances ProductDetailPage gallery and supports trackpad wheel, mouse drag & touch swipe', () => {
    vi.useFakeTimers();
    try {
      renderRoute('/product/mirchi-powder');
      const track = screen.getByTestId('product-carousel-track');
      const carousel = track.parentElement!;
      expect(screen.getByText('1 / 4')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(3900);
      });
      expect(track).toHaveStyle({ transform: 'translateX(-100%)' });
      expect(screen.getByText('2 / 4')).toBeInTheDocument();

      // Laptop two-finger trackpad horizontal swipe
      act(() => {
        vi.advanceTimersByTime(500);
      });
      fireEvent.wheel(carousel, { deltaX: 60, deltaY: 0 });
      expect(track).toHaveStyle({ transform: 'translateX(-200%)' });
      expect(screen.getByText('3 / 4')).toBeInTheDocument();

      // Laptop mouse click-and-drag horizontal swipe
      fireEvent.mouseDown(carousel, { clientX: 300 });
      fireEvent.mouseMove(carousel, { clientX: 200 });
      fireEvent.mouseUp(carousel, { clientX: 200 });
      expect(track).toHaveStyle({ transform: 'translateX(-300%)' });
      expect(screen.getByText('4 / 4')).toBeInTheDocument();

      // Mobile finger swipe back to previous slide
      fireEvent.touchStart(carousel, { touches: [{ clientX: 100 }] });
      fireEvent.touchMove(carousel, { touches: [{ clientX: 220 }] });
      fireEvent.touchEnd(carousel, { changedTouches: [{ clientX: 220 }] });
      expect(track).toHaveStyle({ transform: 'translateX(-200%)' });
      expect(screen.getByText('3 / 4')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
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

  it('automatically advances full-page hero banner without manual slide buttons', () => {
    vi.useFakeTimers();
    try {
      renderRoute('/');

      expect(screen.queryByRole('button', { name: /Next hero slide/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Pause hero slideshow/i })).not.toBeInTheDocument();
      expect(screen.queryByText('01 / 03')).not.toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: /Bring Home the Taste of Tradition/i }),
      ).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(2900);
      });
      expect(screen.queryByText('02 / 03')).not.toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: /Fresh Dosa Batter & Ginger-Garlic Paste/i }),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('filters all products by category tab and opens cart drawer without bottom dock bar', async () => {
    const user = userEvent.setup();
    renderRoute('/');

    await user.click(screen.getByRole('tab', { name: /^Pickles$/i }));
    const main = screen.getByRole('main');
    expect(within(main).getByRole('heading', { name: /All Products \(4\)/i })).toBeInTheDocument();
    const mangoTitleLink = within(main).getByRole('link', { name: 'Mango Pickle' });
    expect(mangoTitleLink).toBeInTheDocument();

    const mangoCard = mangoTitleLink.closest('article');
    expect(mangoCard).not.toBeNull();
    const pickleCardVariants = within(main).getByRole('group', {
      name: /Pack sizes for Mango Pickle/i,
    });
    await user.click(within(pickleCardVariants).getByRole('button', { name: '500 g' }));
    expect(within(mangoCard as HTMLElement).getByText('₹360')).toBeInTheDocument();

    // Adding from ProductCard switches to inline stepper without rendering a bottom cart dock bar
    await user.click(
      within(mangoCard as HTMLElement).getByRole('button', { name: /Add Mango Pickle to cart/i }),
    );
    const viewCartBtn = within(mangoCard as HTMLElement).getByRole('button', {
      name: /View Cart/i,
    });
    expect(viewCartBtn).toBeInTheDocument();
    expect(within(main).queryByLabelText(/Added products in your cart/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open cart \(1 items\)/i })).toBeInTheDocument();

    await user.click(viewCartBtn);
    expect(screen.getByRole('dialog', { name: /Shopping cart drawer/i })).toBeInTheDocument();
  });

  it('displays verified business details and registrations on the About Us page without placeholders', () => {
    renderRoute('/about');

    const main = screen.getByRole('main');
    expect(within(main).getByRole('heading', { name: /Why Families Trust SSS Masala/i })).toBeInTheDocument();
    expect(within(main).getByText('20126232000378')).toBeInTheDocument();
    expect(within(main).getByText('37CGCPS2234Q1ZV')).toBeInTheDocument();
    expect(within(main).getByText('UDYAM-AP-05-0021336')).toBeInTheDocument();
    expect(within(main).getByText(/AP-11-31-007-04284176/i)).toBeInTheDocument();
    expect(within(main).getAllByText(/THE SSS MASALA AND KIRANA/i).length).toBeGreaterThanOrEqual(
      1,
    );
    expect(within(main).queryByText(/Brand Story Template/i)).not.toBeInTheDocument();
    expect(within(main).queryByRole('link', { name: /Browse Spice Powders/i })).not.toBeInTheDocument();
    expect(
      within(main).getByTitle(/THE SSS MASALA AND KIRANA location on Google Maps/i),
    ).toHaveAttribute('src', expect.stringContaining('14.468451,78.816841'));
    expect(
      within(main).getByRole('link', { name: /Open in Google Maps/i }),
    ).toHaveAttribute('href', 'https://maps.app.goo.gl/Z64mUqM5Mpq8kBmR7');
    expect(
      within(main).getByRole('link', { name: /Get Directions/i }),
    ).toHaveAttribute('href', 'https://maps.app.goo.gl/Z64mUqM5Mpq8kBmR7');
  });

  it('removes the top announcement bar and moves utility links into the Customer Care dropdown menu', async () => {
    const user = userEvent.setup();
    renderRoute('/');

    expect(screen.queryByRole('region', { name: /Storefront notice/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/FREE SHIPPING ₹499\+/i)).not.toBeInTheDocument();

    const trigger = screen.getByRole('button', { name: /Customer Care/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);

    const menu = screen.getByRole('menu', { name: /Customer Care links/i });
    expect(within(menu).getByRole('menuitem', { name: /Track Orders/i })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Storage & FAQ/i })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Help & Contact/i })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Shipping & Policies/i })).toBeInTheDocument();

    await user.click(within(menu).getByRole('menuitem', { name: /Storage & FAQ/i }));
    expect(screen.queryByRole('menu', { name: /Customer Care links/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Frequently Asked Questions/i })).toBeInTheDocument();
  });

  it('allows customers to rate a product on ProductDetailPage and persists ratings', async () => {
    const user = userEvent.setup();
    renderRoute('/product/mirchi-powder');

    const ratingSection = screen.getByRole('region', { name: /Customer Rating/i });
    const addToCartBtn = screen.getByRole('button', { name: /Add to Cart/i });
    const relatedSection = screen.getByRole('region', { name: /Related Products/i });
    expect(
      addToCartBtn.compareDocumentPosition(ratingSection) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      ratingSection.compareDocumentPosition(relatedSection) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(within(ratingSection).getByText(/Be the first to rate/i)).toBeInTheDocument();

    await user.click(within(ratingSection).getByRole('button', { name: /Submit Rating/i }));
    expect(within(ratingSection).getByRole('alert')).toHaveTextContent(
      /Please select 1 to 5 stars/i,
    );

    await user.click(within(ratingSection).getByRole('button', { name: /Rate 5 out of 5 stars/i }));
    await user.type(within(ratingSection).getByLabelText(/Your name/i), 'Ramesh');
    await user.type(
      within(ratingSection).getByLabelText(/Your review/i),
      'Rich colour and fresh spice aroma.',
    );
    await user.click(within(ratingSection).getByRole('button', { name: /Submit Rating/i }));

    expect(within(ratingSection).getByText(/5 \/ 5 \(1 rating\)/i)).toBeInTheDocument();
    expect(within(ratingSection).getByText('Ramesh')).toBeInTheDocument();
    expect(within(ratingSection).getByText('Rich colour and fresh spice aroma.')).toBeInTheDocument();
  });

  it('tracks and displays Recently Viewed Products alongside Related Products and clears history', async () => {
    const user = userEvent.setup();
    const firstVisit = renderRoute('/product/chicken-pickle');
    expect(screen.queryByRole('region', { name: /Recently Viewed Products/i })).not.toBeInTheDocument();
    firstVisit.unmount();

    renderRoute('/product/coriander-powder');
    expect(screen.queryByText(/Sample Stock:/i)).not.toBeInTheDocument();
    const relatedSection = screen.getByRole('region', { name: /Related Products/i });
    expect(relatedSection.querySelector('.product-grid-mobile-horizontal')).not.toBeNull();

    const recentSection = screen.getByRole('region', { name: /Recently Viewed Products/i });
    expect(recentSection.querySelector('.product-grid-mobile-horizontal')).not.toBeNull();
    expect(within(recentSection).getByRole('link', { name: 'Chicken Pickle' })).toBeInTheDocument();
    expect(within(recentSection).queryByRole('link', { name: 'Coriander Powder' })).not.toBeInTheDocument();

    await user.click(within(recentSection).getByRole('button', { name: /Clear History/i }));
    expect(screen.queryByRole('region', { name: /Recently Viewed Products/i })).not.toBeInTheDocument();
  });

  it('sets canonical URL, robots index/noindex directives, and Product/FAQ JSON-LD structured data per route', async () => {
    const productView = renderRoute('/product/mirchi-powder');
    expect(document.title).toContain('Chilli Powder');
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://sss-masala.vercel.app/product/mirchi-powder',
    );
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow, max-image-preview:large',
    );
    const jsonLd = document.getElementById('sss-page-jsonld')?.textContent ?? '';
    expect(jsonLd).toContain('"@type":"Product"');
    expect(jsonLd).toContain('"priceCurrency":"INR"');
    productView.unmount();

    const faqView = renderRoute('/faq');
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://sss-masala.vercel.app/faq',
    );
    expect(document.getElementById('sss-page-jsonld')?.textContent ?? '').toContain(
      '"@type":"FAQPage"',
    );
    faqView.unmount();

    renderRoute('/cart');
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
  });
});
