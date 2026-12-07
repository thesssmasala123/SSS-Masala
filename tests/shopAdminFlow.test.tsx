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

describe('Shop Manager — Bulk Products & Variants', () => {
  it('opens Shop Manager from header and publishes multiple products with variants live to HomePage', async () => {
    const user = userEvent.setup();
    renderAt('/');

    const header = screen.getByRole('banner');
    await user.click(within(header).getByRole('link', { name: /Shop Manager/i }));

    expect(
      screen.getByRole('heading', { name: /Shop Manager — Bulk Products & Variants/i }),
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
    expect(garamLink).toBeInTheDocument();

    const garamCard = garamLink.closest('article')!;
    const variantsGroup = within(garamCard).getByRole('group', {
      name: /Pack sizes for Garam Masala Powder/i,
    });
    expect(within(variantsGroup).getByRole('button', { name: '500 g' })).toBeInTheDocument();
    await user.click(within(variantsGroup).getByRole('button', { name: '250 g' }));
    expect(within(garamCard).getByText('₹320')).toBeInTheDocument();
  });

  it('imports bulk CSV products and applies bulk variants across selected products', async () => {
    const user = userEvent.setup();
    renderAt('/admin');

    await user.click(screen.getByRole('tab', { name: /CSV Bulk Import/i }));
    await user.click(screen.getByRole('button', { name: /Fill Example CSV/i }));
    expect(screen.getByText(/3 valid row\(s\) detected/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Import 3 Valid Product\(s\)/i }));
    expect(await screen.findByText(/Imported 3 product\(s\) from CSV/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Bulk Variants & Catalog \(20\)/i }));
    await user.click(screen.getByRole('checkbox', { name: /Select Mirchi Powder/i }));
    await user.click(screen.getByRole('checkbox', { name: /Select Turmeric Powder/i }));

    await user.click(screen.getByRole('button', { name: /Apply Variants to 2 Selected/i }));
    expect(
      await screen.findByText(/Applied 1 variant\(s\) to 2 product\(s\)/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /View Live Storefront/i }));
    expect(screen.getByRole('heading', { name: /All Products \(20\)/i })).toBeInTheDocument();
    const collectionsSection = screen.getByRole('region', { name: /Featured Collections/i });
    const mirchiCard = within(collectionsSection)
      .getByRole('link', { name: 'Mirchi Powder' })
      .closest('article')!;
    expect(within(mirchiCard).getByRole('button', { name: '1 kg Bulk Pack' })).toBeInTheDocument();
  });
});
