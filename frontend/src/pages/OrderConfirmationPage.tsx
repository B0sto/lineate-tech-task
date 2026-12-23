import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { fetchOrder } from '../api/orders';
import { useApiData } from '../api/useApiData';
import { OrderSummary } from '../components/OrderSummary';
import { EmptyState, ErrorState, LoadingState } from '../components/PageStates';
import type { Order, OrderStatus } from '../types/order';
import { formatPrice } from '../utils/money';

const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
};

export function OrderConfirmationPage() {
  const { orderId = '' } = useParams();
  const load = useCallback(() => fetchOrder(orderId), [orderId]);
  const { state, retry } = useApiData(load);

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Order confirmed</h1>

      {state.status === 'loading' && <LoadingState label="Loading your order…" />}

      {state.status === 'error' &&
        (isNotFound(state.error) ? (
          <EmptyState title="We couldn't find this order.">
            <ContinueShoppingLink />
          </EmptyState>
        ) : (
          <ErrorState message={state.message} onRetry={retry} />
        ))}

      {state.status === 'success' && <OrderDetails order={state.data} />}
    </section>
  );
}

function OrderDetails({ order }: { order: Order }) {
  const placedAt = new Date(order.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div className="space-y-6">
      <div className="space-y-1 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
        <p className="font-medium text-emerald-900">Thank you, {order.customerName}!</p>
        <p className="text-sm text-emerald-800">
          Order number <span className="font-mono">{order.id}</span>, placed on {placedAt} for {order.customerEmail}.
        </p>
        <p className="text-sm text-emerald-800">
          Status: <span className="font-semibold">{STATUS_LABELS[order.status]}</span>
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <ul aria-label="Ordered items" className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white px-4">
          {order.items.map((item) => (
            <li key={item.productId} className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="font-medium">{item.productName}</p>
                <p className="text-sm text-slate-600">
                  {item.quantity} × {formatPrice(item.unitPriceCents)}
                </p>
              </div>
              <p className="font-medium tabular-nums">{formatPrice(item.lineTotalCents)}</p>
            </li>
          ))}
        </ul>

        <aside className="h-fit space-y-4 rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Summary</h2>
          <OrderSummary
            subtotalCents={order.subtotalCents}
            shippingCents={order.shippingCents}
            totalCents={order.totalCents}
          />
        </aside>
      </div>

      <ContinueShoppingLink />
    </div>
  );
}

function ContinueShoppingLink() {
  return (
    <Link to="/" className="inline-block text-sm font-medium text-indigo-600 hover:underline">
      Continue shopping
    </Link>
  );
}

// A malformed id (400) and a missing order (404) both mean there is nothing to show; retrying will not help.
function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400);
}
