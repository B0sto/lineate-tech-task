import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { fetchOrder } from '../api/orders';
import { renderApp } from '../test/renderApp';
import type { Order } from '../types/order';

vi.mock('../api/orders', () => ({ fetchOrder: vi.fn(), createOrder: vi.fn() }));

const orderId = '3f2a4c1e-8b7d-4e6f-9a0b-1c2d3e4f5a6b';

const order: Order = {
  id: orderId,
  status: 'PENDING',
  customerName: 'Ada Lovelace',
  customerEmail: 'ada@example.com',
  subtotalCents: 20548,
  shippingCents: 0,
  totalCents: 20548,
  createdAt: '2026-12-23T10:00:00.000Z',
  items: [
    { productId: 1, productName: 'Keyboard', unitPriceCents: 8999, quantity: 2, lineTotalCents: 17998 },
    { productId: 2, productName: 'Mouse', unitPriceCents: 2550, quantity: 1, lineTotalCents: 2550 },
  ],
};

describe('OrderConfirmationPage', () => {
  beforeEach(() => {
    vi.mocked(fetchOrder).mockReset();
  });

  it('loads the order from the url and shows its items and totals', async () => {
    vi.mocked(fetchOrder).mockResolvedValue(order);
    renderApp(`/orders/${orderId}`);

    expect(screen.getByRole('status')).toHaveTextContent('Loading your order…');
    expect(await screen.findByText('Thank you, Ada Lovelace!')).toBeInTheDocument();
    expect(screen.getByText(orderId)).toBeInTheDocument();
    expect(fetchOrder).toHaveBeenCalledWith(orderId);
    expect(screen.getByText('Pending')).toBeInTheDocument();

    const items = within(screen.getByRole('list', { name: 'Ordered items' }));
    expect(items.getByText('Keyboard')).toBeInTheDocument();
    expect(items.getByText('2 × $89.99')).toBeInTheDocument();
    expect(items.getByText('$179.98')).toBeInTheDocument();

    const summary = within(screen.getByLabelText('Order summary'));
    expect(summary.getByText('Shipping').nextElementSibling).toHaveTextContent('Free');
    expect(summary.getByText('Total').nextElementSibling).toHaveTextContent('$205.48');
  });

  it('shows a not found message for an unknown order', async () => {
    vi.mocked(fetchOrder).mockRejectedValue(new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found'));
    renderApp(`/orders/${orderId}`);

    expect(await screen.findByText("We couldn't find this order.")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('lets the user retry after a network error', async () => {
    vi.mocked(fetchOrder)
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'))
      .mockResolvedValueOnce(order);
    const { user } = renderApp(`/orders/${orderId}`);

    await user.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Thank you, Ada Lovelace!')).toBeInTheDocument();
  });
});
