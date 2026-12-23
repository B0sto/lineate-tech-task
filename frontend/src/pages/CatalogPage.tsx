import { fetchProducts } from '../api/products';
import { useApiData } from '../api/useApiData';
import { EmptyState, ErrorState, LoadingState } from '../components/PageStates';
import { ProductCard } from '../components/ProductCard';
import { useCart } from '../context/CartContext';

export function CatalogPage() {
  const { state, retry } = useApiData(fetchProducts);
  const { items, addItem } = useCart();

  const quantityInCart = new Map(items.map((item) => [item.productId, item.quantity]));

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Products</h1>

      {state.status === 'loading' && <LoadingState label="Loading products…" />}

      {state.status === 'error' && <ErrorState message={state.message} onRetry={retry} />}

      {state.status === 'success' && state.data.length === 0 && (
        <EmptyState title="No products available right now." />
      )}

      {state.status === 'success' && state.data.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {state.data.map((product) => (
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
