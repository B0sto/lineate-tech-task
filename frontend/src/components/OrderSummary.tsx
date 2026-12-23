import { formatPrice } from '../utils/money';

interface OrderSummaryProps {
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  isUpdating?: boolean;
}

// Only displays amounts the server calculated; it never adds anything up itself.
export function OrderSummary({ subtotalCents, shippingCents, totalCents, isUpdating = false }: OrderSummaryProps) {
  return (
    <dl
      aria-label="Order summary"
      aria-busy={isUpdating}
      className={`space-y-2 text-sm ${isUpdating ? 'opacity-60' : ''}`}
    >
      <div className="flex justify-between">
        <dt className="text-slate-600">Subtotal</dt>
        <dd>{formatPrice(subtotalCents)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-slate-600">Shipping</dt>
        <dd>{shippingCents === 0 ? 'Free' : formatPrice(shippingCents)}</dd>
      </div>
      <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold">
        <dt>Total</dt>
        <dd>{formatPrice(totalCents)}</dd>
      </div>
      {isUpdating && <p className="text-xs text-slate-500">Updating totals…</p>}
    </dl>
  );
}
