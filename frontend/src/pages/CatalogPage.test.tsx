import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { fetchProducts } from '../api/products';
import { CART_STORAGE_KEY } from '../context/CartContext';
import { renderApp } from '../test/renderApp';
import type { Product } from '../types/product';

vi.mock('../api/products', () => ({ fetchProducts: vi.fn() }));

const products: Product[] = [
  { id: 1, name: 'Keyboard', description: 'Mechanical keyboard', priceCents: 8999, stock: 20 },
  { id: 2, name: 'Desk Lamp', description: 'LED lamp', priceCents: 3999, stock: 1 },
  { id: 3, name: 'Earbuds', description: 'Wireless earbuds', priceCents: 14999, stock: 0 },
];

function productCard(name: string) {
  const card = screen.getByRole('heading', { name }).closest('article');
  if (!card) throw new Error(`No product card for ${name}`);
  return within(card);
}

describe('CatalogPage', () => {
  beforeEach(() => {
    vi.mocked(fetchProducts).mockReset();
  });

  it('shows a loading state and then the products with prices and stock', async () => {
    vi.mocked(fetchProducts).mockResolvedValue(products);
    renderApp('/');

    expect(screen.getByRole('status')).toHaveTextContent('Loading products…');

    expect(await screen.findByRole('heading', { name: 'Keyboard' })).toBeInTheDocument();
    expect(productCard('Keyboard').getByText('$89.99')).toBeInTheDocument();
    expect(productCard('Keyboard').getByText('In stock')).toBeInTheDocument();
    expect(productCard('Desk Lamp').getByText('Only 1 left')).toBeInTheDocument();
    expect(productCard('Earbuds').getByText('Sold out')).toBeInTheDocument();
  });

  it('shows the error and loads again when the user retries', async () => {
    vi.mocked(fetchProducts)
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'))
      .mockResolvedValueOnce(products);
    const { user } = renderApp('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Keyboard' })).toBeInTheDocument();
    expect(fetchProducts).toHaveBeenCalledTimes(2);
  });

  it('shows an empty state when there are no products', async () => {
    vi.mocked(fetchProducts).mockResolvedValue([]);
    renderApp('/');

    expect(await screen.findByText('No products available right now.')).toBeInTheDocument();
  });

  it('adds products to the cart and updates the header count', async () => {
    vi.mocked(fetchProducts).mockResolvedValue(products);
    const { user } = renderApp('/');
    await screen.findByRole('heading', { name: 'Keyboard' });

    await user.click(screen.getByRole('button', { name: 'Add Keyboard to cart' }));
    await user.click(screen.getByRole('button', { name: 'Add Keyboard to cart' }));

    expect(screen.getByRole('link', { name: 'Cart, 2 items' })).toBeInTheDocument();
    expect(productCard('Keyboard').getByText('2 in cart')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '[]')).toEqual([{ productId: 1, quantity: 2 }]);
  });

  it('does not let the cart hold more than the available stock', async () => {
    vi.mocked(fetchProducts).mockResolvedValue(products);
    const { user } = renderApp('/');
    await screen.findByRole('heading', { name: 'Desk Lamp' });

    const addLamp = screen.getByRole('button', { name: 'Add Desk Lamp to cart' });
    await user.click(addLamp);

    expect(addLamp).toBeDisabled();
    expect(addLamp).toHaveTextContent('Limit reached');
    expect(screen.getByRole('link', { name: 'Cart, 1 item' })).toBeInTheDocument();
  });

  it('disables adding a sold-out product', async () => {
    vi.mocked(fetchProducts).mockResolvedValue(products);
    renderApp('/');

    const addEarbuds = await screen.findByRole('button', { name: 'Add Earbuds to cart' });

    expect(addEarbuds).toBeDisabled();
    expect(addEarbuds).toHaveTextContent('Out of stock');
  });
});
