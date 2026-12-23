import { useEffect, useState } from 'react';
import { getErrorMessage } from '../api/client';
import { fetchProducts } from '../api/products';
import { EmptyState, ErrorState, LoadingState } from '../components/PageStates';
import { ProductCard } from '../components/ProductCard';
import { useCart } from '../context/CartContext';
import type { Product } from '../types/product';

type ProductsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; products: Product[] };

export function CatalogPage() {
  const [state, setState] = useState<ProductsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const { items, addItem } = useCart();

  useEffect(() => {
    // Ignore a response that arrives after the page was left or a retry started.
    let ignore = false;
    fetchProducts().then(
      (products) => {
        if (!ignore) setState({ status: 'success', products });
      },
      (error: unknown) => {
        if (!ignore) setState({ status: 'error', message: getErrorMessage(error) });
      },
    );
    return () => {
      ignore = true;
    };
  }, [attempt]);

  function retry() {
    setState({ status: 'loading' });
    setAttempt((current) => current + 1);
  }

  const quantityInCart = new Map(items.map((item) => [item.productId, item.quantity]));

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Products</h1>

      {state.status === 'loading' && <LoadingState label="Loading products…" />}

      {state.status === 'error' && <ErrorState message={state.message} onRetry={retry} />}

      {state.status === 'success' && state.products.length === 0 && (
        <EmptyState title="No products available right now." />
      )}

      {state.status === 'success' && state.products.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {state.products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              quantityInCart={quantityInCart.get(product.id) ?? 0}
              onAddToCart={addItem}
            />
          ))}
        </div>
      )}
    </section>
  );
}
