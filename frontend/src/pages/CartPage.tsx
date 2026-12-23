import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { fetchCartQuote } from '../api/cart';
import { ApiError, getErrorMessage } from '../api/client';
import { CartLine } from '../components/CartLine';
import { CheckoutForm } from '../components/CheckoutForm';
import { OrderSummary } from '../components/OrderSummary';
import { EmptyState, ErrorState, LoadingState } from '../components/PageStates';
import { useCart } from '../context/CartContext';
import type { CartItem, CartQuote } from '../types/cart';

// Each result remembers which cart and attempt it was for, so an outdated one is never mistaken for current.
type QuoteResult = { forItems: CartItem[]; forAttempt: number } & (
  | { status: 'success'; quote: CartQuote }
  | { status: 'error'; message: string }
);

export function CartPage() {
  const { items, setQuantity, removeItem } = useCart();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<QuoteResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (items.length === 0) return;

    let ignore = false;
    fetchCartQuote(items).then(
      (quote) => {
        if (!ignore) setResult({ forItems: items, forAttempt: attempt, status: 'success', quote });
      },
      (error: unknown) => {
        if (ignore) return;
        const missingIds = missingProductIds(error);
        if (missingIds.length > 0) {
          // Removing the items changes the cart, which requests a fresh quote.
          missingIds.forEach(removeItem);
          setNotice('Some items are no longer available and were removed from your cart.');
          return;
        }
        setResult({ forItems: items, forAttempt: attempt, status: 'error', message: getErrorMessage(error) });
      },
    );
    return () => {
      ignore = true;
    };
  }, [items, attempt, removeItem]);

  const noticeBanner = notice && (
    <p role="status" className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
      {notice}
    </p>
  );

  if (items.length === 0) {
    return (
      <section className="space-y-6">
        <h1 className="text-2xl font-semibold">Your cart</h1>
        {noticeBanner}
        <EmptyState title="Your cart is empty.">
          <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
            Browse products
          </Link>
        </EmptyState>
      </section>
    );
  }

  const isCurrent = result !== null && result.forItems === items && result.forAttempt === attempt;
  // Keep showing the last quote while a new one loads, instead of flashing a spinner on every click.
  const quote = result?.status === 'success' ? result.quote : null;
  const linesById = new Map(quote?.items.map((line) => [line.productId, line]));
  const exceedsStock = items.some((item) => {
    const line = linesById.get(item.productId);
    return line !== undefined && item.quantity > line.availableStock;
  });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Your cart</h1>
      {noticeBanner}

      {isCurrent && result.status === 'error' ? (
        <ErrorState message={result.message} onRetry={() => setAttempt((current) => current + 1)} />
      ) : !quote ? (
        <LoadingState label="Loading your cart…" />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white px-4">
            {items.map((item) => {
              const line = linesById.get(item.productId);
              return (
                line && (
                  <CartLine
                    key={item.productId}
                    line={line}
                    quantity={item.quantity}
                    onQuantityChange={setQuantity}
                    onRemove={removeItem}
                  />
                )
              );
            })}
          </ul>

          <aside className="h-fit space-y-4 rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">Summary</h2>
            <OrderSummary
              subtotalCents={quote.subtotalCents}
              shippingCents={quote.shippingCents}
              totalCents={quote.totalCents}
              isUpdating={!isCurrent}
            />
            <div className="space-y-3 border-t border-slate-200 pt-4">
              {exceedsStock && (
                <p className="text-sm text-red-700">
                  Some items exceed the available stock. Lower the quantity or remove them to continue.
                </p>
              )}
              <CheckoutForm
                disabled={!isCurrent || exceedsStock}
                onCartOutdated={() => setAttempt((current) => current + 1)}
              />
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}

function missingProductIds(error: unknown): number[] {
  if (!(error instanceof ApiError) || error.code !== 'PRODUCT_NOT_FOUND') return [];
  const details = error.details as { productIds?: unknown } | undefined;
  const ids: unknown = details?.productIds;
  return Array.isArray(ids) ? ids.filter((id): id is number => Number.isInteger(id)) : [];
}
