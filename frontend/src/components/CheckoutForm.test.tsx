import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCartQuote } from '../api/cart';
import { ApiError } from '../api/client';
import { createOrder, fetchOrder } from '../api/orders';
import { CART_STORAGE_KEY } from '../context/CartContext';
import { renderApp } from '../test/renderApp';
import type { Order } from '../types/order';

vi.mock('../api/cart', () => ({ fetchCartQuote: vi.fn() }));
vi.mock('../api/orders', () => ({ createOrder: vi.fn(), fetchOrder: vi.fn() }));

const order: Order = {
  id: '3f2a4c1e-8b7d-4e6f-9a0b-1c2d3e4f5a6b',
  status: 'PENDING',
  customerName: 'Ada Lovelace',
  customerEmail: 'ada@example.com',
  subtotalCents: 5100,
  shippingCents: 0,
  totalCents: 5100,
  createdAt: '2026-12-23T10:00:00.000Z',
  items: [{ productId: 2, productName: 'Mouse', unitPriceCents: 2550, quantity: 2, lineTotalCents: 5100 }],
};

function storedCart(): unknown {
  return JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? 'null');
}

async function openCheckout() {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([{ productId: 2, quantity: 2 }]));
  const view = renderApp('/cart');
  await screen.findByRole('button', { name: 'Place order' });
  return view;
}

describe('CheckoutForm', () => {
  beforeEach(() => {
    vi.mocked(createOrder).mockReset();
    vi.mocked(fetchOrder).mockReset();
    vi.mocked(fetchCartQuote).mockResolvedValue({
      items: [{ productId: 2, name: 'Mouse', unitPriceCents: 2550, quantity: 2, lineTotalCents: 5100, availableStock: 5 }],
      subtotalCents: 5100,
      shippingCents: 0,
      totalCents: 5100,
    });
  });

  it('shows validation errors and does not place an order', async () => {
    const { user } = await openCheckout();

    await user.click(screen.getByRole('button', { name: 'Place order' }));

    expect(screen.getByText('Please enter your name.')).toBeInTheDocument();
    expect(screen.getByText('Please enter your email.')).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toHaveAttribute('aria-invalid', 'true');

    await user.type(screen.getByLabelText('Full name'), 'Ada');
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Place order' }));

    expect(screen.queryByText('Please enter your name.')).not.toBeInTheDocument();
    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
    expect(createOrder).not.toHaveBeenCalled();
  });

  it('sends only product ids and quantities, then shows the confirmation and empties the cart', async () => {
    vi.mocked(createOrder).mockResolvedValue(order);
    vi.mocked(fetchOrder).mockResolvedValue(order);
    const { user } = await openCheckout();

    await user.type(screen.getByLabelText('Full name'), '  Ada Lovelace ');
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.click(screen.getByRole('button', { name: 'Place order' }));

    expect(createOrder).toHaveBeenCalledWith({
      customerName: 'Ada Lovelace',
      customerEmail: 'ada@example.com',
      items: [{ productId: 2, quantity: 2 }],
    });
    expect(await screen.findByText('Thank you, Ada Lovelace!')).toBeInTheDocument();
    expect(fetchOrder).toHaveBeenCalledWith(order.id);
    expect(storedCart()).toEqual([]);
    expect(screen.getByRole('link', { name: 'Cart, 0 items' })).toBeInTheDocument();
  });

  it('reloads the cart with the latest stock when the server rejects the order for stock', async () => {
    vi.mocked(createOrder).mockRejectedValue(
      new ApiError(409, 'INSUFFICIENT_STOCK', 'Not enough stock', {
        items: [{ productId: 2, requested: 2, available: 1 }],
      }),
    );
    const { user } = await openCheckout();
    // Another customer bought one Mouse after this cart was priced.
    vi.mocked(fetchCartQuote).mockResolvedValue({
      items: [{ productId: 2, name: 'Mouse', unitPriceCents: 2550, quantity: 2, lineTotalCents: 5100, availableStock: 1 }],
      subtotalCents: 5100,
      shippingCents: 0,
      totalCents: 5100,
    });

    await user.type(screen.getByLabelText('Full name'), 'Ada Lovelace');
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.click(screen.getByRole('button', { name: 'Place order' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Some items sold out while you were checking out.');
    expect(await screen.findByText('Only 1 left. Please lower the quantity.')).toBeInTheDocument();
    expect(fetchCartQuote).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'Place order' })).toBeDisabled();
    expect(storedCart()).toEqual([{ productId: 2, quantity: 2 }]);
  });

  it('keeps the cart and shows the error when the order fails', async () => {
    vi.mocked(createOrder).mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong'));
    const { user } = await openCheckout();

    await user.type(screen.getByLabelText('Full name'), 'Ada Lovelace');
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.click(screen.getByRole('button', { name: 'Place order' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByRole('button', { name: 'Place order' })).toBeEnabled();
    expect(storedCart()).toEqual([{ productId: 2, quantity: 2 }]);
  });
});
