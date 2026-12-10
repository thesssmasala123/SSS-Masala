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

describe('Superadmin Console & Role-Based Authentication Flows', () => {
  it('removes public customer signup, places Superadmin button beside Cart, and lets Superadmin add products', async () => {
    const user = userEvent.setup();

    // Header exposes Superadmin Login beside Cart without public Customer Sign Up
    renderAt('/');
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: /Superadmin Login/i })).toBeInTheDocument();
    await user.click(within(header).getByRole('link', { name: /Superadmin Login/i }));

    expect(
      await screen.findByRole('heading', { name: /Sign In to SSS Masala & Pickles/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Customer Sign Up/i })).not.toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: /Create Initial Owner Account/i }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Owner Rao');
    await user.type(screen.getByLabelText(/Email Address/i), 'owner@sssmasala.in');
    await user.type(screen.getByLabelText(/Password/i), 'OwnerPass123!');
    await user.click(screen.getByRole('button', { name: /Create Superadmin Account/i }));

    expect(
      await screen.findByRole('heading', {
        name: /Superadmin Store Console — Products, Prices & Orders/i,
      }),
    ).toBeInTheDocument();

    // Superadmin Orders tab is accessible
    expect(screen.getByRole('tab', { name: /Customer Orders & DB/i })).toBeInTheDocument();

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

  it('allows Superadmin to import CSV, apply bulk variants, and edit product name, prices & details', async () => {
    const user = userEvent.setup();
    renderAt('/admin');

    expect(
      await screen.findByRole('heading', { name: /Sign In to SSS Masala & Pickles/i }),
    ).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: /Create Initial Owner Account/i }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Owner Rao');
    await user.type(screen.getByLabelText(/Email Address/i), 'owner@sssmasala.in');
    await user.type(screen.getByLabelText(/Password/i), 'OwnerPass123!');
    await user.click(screen.getByRole('button', { name: /Create Superadmin Account/i }));

    expect(
      await screen.findByRole('heading', {
        name: /Superadmin Store Console — Products, Prices & Orders/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /CSV Bulk Import/i }));
    await user.click(screen.getByRole('button', { name: /Fill Example CSV/i }));
    expect(screen.getByText(/3 valid row\(s\) detected/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Import 3 Valid Product\(s\)/i }));
    expect(await screen.findByText(/Imported 3 product\(s\) from CSV/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Edit Products & Prices \(20\)/i }));

    // Edit an existing product's name, description, and pack price
    const chilliRow = screen.getByRole('checkbox', { name: /Select Chilli Powder/i }).closest('div')!;
    await user.click(within(chilliRow).getByRole('button', { name: /Edit Product/i }));

    const nameInput = screen.getByLabelText(/Product Name \*/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Guntur Royal Chilli Powder');

    const descInput = screen.getByLabelText(/Product Description \*/i);
    await user.clear(descInput);
    await user.type(descInput, 'Sun-dried Guntur chilli powder freshly ground to order.');

    const firstPriceInput = screen.getByLabelText(/Chilli Powder variant 1 selling price/i);
    await user.clear(firstPriceInput);
    await user.type(firstPriceInput, '199');

    await user.click(screen.getByRole('button', { name: /Save Product Changes/i }));
    expect(await screen.findByText(/Saved changes to "Guntur Royal Chilli Powder"/i)).toBeInTheDocument();

    // Also test bulk variant application across selected products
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
});
