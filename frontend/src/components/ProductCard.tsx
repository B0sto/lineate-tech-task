import { MAX_QUANTITY_PER_ITEM } from '../context/cartReducer';
import type { Product } from '../types/product';
import { formatPrice } from '../utils/money';

const LOW_STOCK_THRESHOLD = 5;

interface ProductCardProps {
  product: Product;
  quantityInCart: number;
  onAddToCart: (productId: number) => void;
}

export function ProductCard({ product, quantityInCart, onAddToCart }: ProductCardProps) {
  const soldOut = product.stock === 0;
  // The stock check here is only a convenience; the server re-checks stock when the order is placed.
  const limitReached = quantityInCart >= Math.min(product.stock, MAX_QUANTITY_PER_ITEM);

  return (
    <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div
        aria-hidden="true"
        className="mb-4 flex h-32 items-center justify-center rounded-md bg-gradient-to-br from-slate-100 to-slate-200 text-4xl font-semibold text-slate-400"
      >
        {product.name.charAt(0)}
      </div>
      <h2 className="font-semibold">{product.name}</h2>
      <p className="mt-1 flex-1 text-sm text-slate-600">{product.description}</p>
      <div className="mt-4 flex items-center justify-between">
        <span className="text-lg font-semibold">{formatPrice(product.priceCents)}</span>
        <StockLabel stock={product.stock} />
      </div>
      {quantityInCart > 0 && <p className="mt-2 text-sm text-slate-600">{quantityInCart} in cart</p>}
      <button
        type="button"
        onClick={() => onAddToCart(product.id)}
        disabled={soldOut || limitReached}
        aria-label={`Add ${product.name} to cart`}
        className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        {soldOut ? 'Out of stock' : limitReached ? 'Limit reached' : 'Add to cart'}
      </button>
    </article>
  );
}

function StockLabel({ stock }: { stock: number }) {
  if (stock === 0) {
    return <span className="text-sm font-medium text-red-700">Sold out</span>;
  }
  if (stock <= LOW_STOCK_THRESHOLD) {
    return <span className="text-sm font-medium text-amber-700">Only {stock} left</span>;
  }
  return <span className="text-sm font-medium text-emerald-700">In stock</span>;
}
