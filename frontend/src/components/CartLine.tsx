import { MAX_QUANTITY_PER_ITEM } from '../context/cartReducer';
import type { CartQuoteLine } from '../types/cart';
import { formatPrice } from '../utils/money';

interface CartLineProps {
  line: CartQuoteLine;
  /** The quantity in the cart right now, which can be ahead of the last server quote. */
  quantity: number;
  onQuantityChange: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
}

export function CartLine({ line, quantity, onQuantityChange, onRemove }: CartLineProps) {
  const maxQuantity = Math.min(line.availableStock, MAX_QUANTITY_PER_ITEM);
  const isQuoteCurrent = line.quantity === quantity;

  return (
    <li className="flex flex-wrap items-center gap-4 py-4">
      <div className="min-w-40 flex-1">
        <p className="font-medium">{line.name}</p>
        <p className="text-sm text-slate-600">{formatPrice(line.unitPriceCents)} each</p>
        <StockWarning availableStock={line.availableStock} quantity={quantity} />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onQuantityChange(line.productId, quantity - 1)}
          disabled={quantity <= 1}
          aria-label={`Decrease quantity of ${line.name}`}
          className="h-8 w-8 rounded-md border border-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          −
        </button>
        <span aria-label={`Quantity of ${line.name}`} className="w-8 text-center tabular-nums">
          {quantity}
        </span>
        <button
          type="button"
          onClick={() => onQuantityChange(line.productId, quantity + 1)}
          disabled={quantity >= maxQuantity}
          aria-label={`Increase quantity of ${line.name}`}
          className="h-8 w-8 rounded-md border border-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          +
        </button>
      </div>

      <p className="w-24 text-right font-medium tabular-nums">
        {isQuoteCurrent ? formatPrice(line.lineTotalCents) : '…'}
      </p>

      <button
        type="button"
        onClick={() => onRemove(line.productId)}
        aria-label={`Remove ${line.name} from cart`}
        className="text-sm text-slate-500 hover:text-red-700 hover:underline"
      >
        Remove
      </button>
    </li>
  );
}

// Stock can drop after an item was added (someone else bought it), so the cart has to say so.
function StockWarning({ availableStock, quantity }: { availableStock: number; quantity: number }) {
  if (availableStock === 0) {
    return <p className="mt-1 text-sm font-medium text-red-700">Sold out. Please remove this item.</p>;
  }
  if (quantity > availableStock) {
    return (
      <p className="mt-1 text-sm font-medium text-red-700">Only {availableStock} left. Please lower the quantity.</p>
    );
  }
  return null;
}
