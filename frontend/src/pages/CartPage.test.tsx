import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCartQuote } from '../api/cart';
import { ApiError } from '../api/client';
import { CART_STORAGE_KEY } from '../context/CartContext';
import { renderApp } from '../test/renderApp';
import type { CartItem, CartQuote } from '../types/cart';

vi.mock('../api/cart', () => ({ fetchCartQuote: vi.fn() }));

// Stands in for the server: prices and stock live here, never in the cart.
const serverCatalog: Record<number, { name: string; priceCents: number; stock: number }> = {
  1: { name: 'Keyboard', priceCents: 8999, stock: 5 },
  2: { name: 'Mouse', priceCents: 2550, stock: 2 },
};

function serverQuote(items: CartItem[]): CartQuote {
  const lines = items.map(({ productId, quantity }) => {
    const product = serverCatalog[productId];
    if (!product) throw new Error(`Unknown product ${productId}`);
    return {
      productId,
      name: product.name,
      unitPriceCents: product.priceCents,
      quantity,
      lineTotalCents: product.priceCents * quantity,
      availableStock: product.stock,
    };
  });
  const subtotalCents = lines.reduce((sum, line) => sum + line.lineTotalCents, 0);
  const shippingCents = subtotalCents >= 5000 ? 0 : 500;
  return { items: lines, subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}

function startWithCart(items: CartItem[]) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
}

function storedCart(): unknown {
  return JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? 'null');
}

async function findSummary() {
  return within(await screen.findByLabelText('Order summary'));
}

describe('CartPage', () => {
  beforeEach(() => {
    vi.mocked(fetchCartQuote).mockReset();
    vi.mocked(fetchCartQuote).mockImplementation((items) => Promise.resolve(serverQuote(items)));
  });

  it('shows an empty state when the cart is empty', () => {
    renderApp('/cart');

    expect(screen.getByText('Your cart is empty.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/');
    expect(fetchCartQuote).not.toHaveBeenCalled();
  });

  it('shows the lines and the totals calculated by the server', async () => {
    startWithCart([{ productId: 2, quantity: 1 }]);
    renderApp('/cart');

    const summary = await findSummary();

    expect(screen.getByText('Mouse')).toBeInTheDocument();
    expect(screen.getByText('$25.50 each')).toBeInTheDocument();
    expect(summary.getByText('Subtotal').nextElementSibling).toHaveTextContent('$25.50');
    expect(summary.getByText('Shipping').nextElementSibling).toHaveTextContent('$5.00');
    expect(summary.getByText('Total').nextElementSibling).toHaveTextContent('$30.50');
    expect(fetchCartQuote).toHaveBeenCalledWith([{ productId: 2, quantity: 1 }]);
  });

  it('displays the server totals as they are, without recalculating them', async () => {
    startWithCart([{ productId: 1, quantity: 1 }]);
    vi.mocked(fetchCartQuote).mockResolvedValue({
      items: [{ productId: 1, name: 'Keyboard', unitPriceCents: 100, quantity: 1, lineTotalCents: 100, availableStock: 5 }],
      subtotalCents: 123,
      shippingCents: 45,
      totalCents: 678,
    });
    renderApp('/cart');

    const summary = await findSummary();

    expect(summary.getByText('Subtotal').nextElementSibling).toHaveTextContent('$1.23');
    expect(summary.getByText('Total').nextElementSibling).toHaveTextContent('$6.78');
  });

  it('asks the server for new totals when a quantity changes', async () => {
    startWithCart([{ productId: 2, quantity: 1 }]);
    const { user } = renderApp('/cart');
    await findSummary();

    await user.click(screen.getByRole('button', { name: 'Increase quantity of Mouse' }));

    expect(screen.getByLabelText('Quantity of Mouse')).toHaveTextContent('2');
    expect(fetchCartQuote).toHaveBeenLastCalledWith([{ productId: 2, quantity: 2 }]);
    const summary = await findSummary();
    await waitFor(() => expect(summary.getByText('Total').nextElementSibling).toHaveTextContent('$51.00'));
    expect(summary.getByText('Shipping').nextElementSibling).toHaveTextContent('Free');
    expect(storedCart()).toEqual([{ productId: 2, quantity: 2 }]);

    await user.click(screen.getByRole('button', { name: 'Decrease quantity of Mouse' }));

    expect(fetchCartQuote).toHaveBeenLastCalledWith([{ productId: 2, quantity: 1 }]);
    await waitFor(() => expect(summary.getByText('Total').nextElementSibling).toHaveTextContent('$30.50'));
  });

  it('limits quantity buttons to between 1 and the available stock', async () => {
    startWithCart([{ productId: 2, quantity: 2 }]);
    renderApp('/cart');
    await findSummary();

    expect(screen.getByRole('button', { name: 'Increase quantity of Mouse' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Decrease quantity of Mouse' })).toBeEnabled();
  });

  it('warns when the cart holds more than the stock and blocks checkout until it is fixed', async () => {
    startWithCart([{ productId: 2, quantity: 3 }]);
    const { user } = renderApp('/cart');
    await findSummary();

    expect(screen.getByText('Only 2 left. Please lower the quantity.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Place order' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Decrease quantity of Mouse' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Place order' })).toBeEnabled());
    expect(screen.queryByText('Only 2 left. Please lower the quantity.')).not.toBeInTheDocument();
  });

  it('asks the user to remove a sold-out item', async () => {
    startWithCart([{ productId: 1, quantity: 1 }]);
    vi.mocked(fetchCartQuote).mockResolvedValue({
      items: [{ productId: 1, name: 'Keyboard', unitPriceCents: 8999, quantity: 1, lineTotalCents: 8999, availableStock: 0 }],
      subtotalCents: 8999,
      shippingCents: 0,
      totalCents: 8999,
    });
    renderApp('/cart');
    await findSummary();

    expect(screen.getByText('Sold out. Please remove this item.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Place order' })).toBeDisabled();
  });

  it('removes items and shows the empty state when the last one is removed', async () => {
    startWithCart([
      { productId: 1, quantity: 1 },
      { productId: 2, quantity: 1 },
    ]);
    const { user } = renderApp('/cart');
    await findSummary();

    await user.click(screen.getByRole('button', { name: 'Remove Keyboard from cart' }));

    expect(screen.queryByText('Keyboard')).not.toBeInTheDocument();
    expect(fetchCartQuote).toHaveBeenLastCalledWith([{ productId: 2, quantity: 1 }]);
    expect(screen.getByRole('link', { name: 'Cart, 1 item' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Mouse from cart' }));

    expect(screen.getByText('Your cart is empty.')).toBeInTheDocument();
    expect(storedCart()).toEqual([]);
  });

  it('shows an error and loads again when the user retries', async () => {
    startWithCart([{ productId: 2, quantity: 1 }]);
    vi.mocked(fetchCartQuote).mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'));
    const { user } = renderApp('/cart');

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Mouse')).toBeInTheDocument();
    expect(fetchCartQuote).toHaveBeenCalledTimes(2);
  });

  it('removes products that no longer exist and tells the user', async () => {
    startWithCart([
      { productId: 1, quantity: 1 },
      { productId: 99, quantity: 1 },
    ]);
    vi.mocked(fetchCartQuote).mockImplementation((items) =>
      items.some((item) => item.productId === 99)
        ? Promise.reject(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Gone', { productIds: [99] }))
        : Promise.resolve(serverQuote(items)),
    );
    renderApp('/cart');

    expect(await screen.findByText('Keyboard')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Some items are no longer available');
    expect(storedCart()).toEqual([{ productId: 1, quantity: 1 }]);
  });
});
