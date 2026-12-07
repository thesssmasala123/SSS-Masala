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

describe('Shop Manager & Role-Based Authentication Flows', () => {
  it('blocks guest & customer access to /admin cleanly and exposes /admin to Store Owner', async () => {
    const user = userEvent.setup();

    // Visiting /admin while signed out redirects to /login
    renderAt('/admin');
    expect(
      await screen.findByRole('heading', { name: /Sign In to SSS Masala & Pickles/i }),
    ).toBeInTheDocument();

    // Register as a normal customer -> visiting /admin is restricted
    await user.click(screen.getByRole('tab', { name: /Customer Sign Up/i }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Customer Priya');
    await user.type(screen.getByLabelText(/Email Address/i), 'priya@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'Password123');
    await user.click(screen.getByRole('button', { name: /Create Customer Account/i }));

    expect(
      await screen.findByRole('heading', { name: /Staff or Owner Role Required/i }),
    ).toBeInTheDocument();

    // Sign out, then initialize Store Owner and sign in to access /admin
    await user.click(screen.getByRole('link', { name: /Go to My Account/i }));
    await user.click(await screen.findByRole('button', { name: /Sign Out/i }));
    await user.click(screen.getByRole('link', { name: /Sign in/i }));

    await user.click(await screen.findByRole('button', { name: /Create Initial Owner Account/i }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Owner Rao');
    await user.type(screen.getByLabelText(/Email Address/i), 'owner@sssmasala.in');
    await user.type(screen.getByLabelText(/Password/i), 'OwnerPass123!');
    await user.click(screen.getByRole('button', { name: /Create Store Owner Account/i }));

    expect(
      await screen.findByRole('heading', { name: /Shop Manager — Bulk Products & Variants/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Load 2 Sample Products/i }));
    await user.click(screen.getByRole('button', { name: /Publish 2 Product\(s\) to Store/i }));
    expect(
      await screen.findByText(/Published 2 new product\(s\) with variants/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /View Live Storefront/i }));
    expect(screen.getByRole('heading', { name: /All Products \(19\)/i })).toBeInTheDocument();

    const main = screen.getByRole('main');
    const garamLink = within(main).getByRole('link', { name: 'Garam Masala Powder' });
    const garamCard = garamLink.closest('article')!;
    await user.click(
      within(garamCard).getByRole('button', { name: '250 g' }),
    );
    expect(within(garamCard).getByText('₹320')).toBeInTheDocument();
  });

  it('allows owner to import bulk CSV products and apply bulk pack variants', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.click(await screen.findByRole('button', { name: /Create Initial Owner Account/i }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Owner Rao');
    await user.type(screen.getByLabelText(/Email Address/i), 'owner@sssmasala.in');
    await user.type(screen.getByLabelText(/Password/i), 'OwnerPass123!');
    await user.click(screen.getByRole('button', { name: /Create Store Owner Account/i }));

    expect(
      await screen.findByRole('heading', { name: /Shop Manager — Bulk Products & Variants/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /CSV Bulk Import/i }));
    await user.click(screen.getByRole('button', { name: /Fill Example CSV/i }));
    expect(screen.getByText(/3 valid row\(s\) detected/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Import 3 Valid Product\(s\)/i }));
    expect(await screen.findByText(/Imported 3 product\(s\) from CSV/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Bulk Variants & Catalog \(20\)/i }));
    await user.click(screen.getByRole('checkbox', { name: /Select Chilli Powder/i }));
    await user.click(screen.getByRole('checkbox', { name: /Select Turmeric Powder/i }));

    await user.click(screen.getByRole('button', { name: /Apply Variants to 2 Selected/i }));
    expect(
      await screen.findByText(/Applied 1 variant\(s\) to 2 product\(s\)/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /View Live Storefront/i }));
    expect(screen.getByRole('heading', { name: /All Products \(20\)/i })).toBeInTheDocument();
    const mirchiCard = screen.getByRole('link', { name: 'Chilli Powder' }).closest('article')!;
    expect(within(mirchiCard).getByRole('button', { name: '1 kg Bulk Pack' })).toBeInTheDocument();
  });
});
