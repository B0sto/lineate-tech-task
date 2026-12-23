import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { CART_STORAGE_KEY, CartProvider, useCart } from './CartContext';

function renderCart() {
  return renderHook(() => useCart(), {
    wrapper: ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>,
  });
}

function storedCart(): unknown {
  return JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? 'null');
}

describe('CartContext', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('adds, updates and removes items and keeps the item count in sync', () => {
    const { result } = renderCart();

    act(() => result.current.addItem(1));
    act(() => result.current.addItem(2, 2));
    expect(result.current.itemCount).toBe(3);

    act(() => result.current.setQuantity(1, 5));
    expect(result.current.items).toEqual([
      { productId: 1, quantity: 5 },
      { productId: 2, quantity: 2 },
    ]);
    expect(result.current.itemCount).toBe(7);

    act(() => result.current.removeItem(1));
    expect(result.current.items).toEqual([{ productId: 2, quantity: 2 }]);
    expect(result.current.itemCount).toBe(2);
  });

  it('saves the cart to localStorage', () => {
    const { result } = renderCart();

    act(() => result.current.addItem(3, 2));

    expect(storedCart()).toEqual([{ productId: 3, quantity: 2 }]);
  });

  it('restores the cart from localStorage', () => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([{ productId: 4, quantity: 3 }]));

    const { result } = renderCart();

    expect(result.current.items).toEqual([{ productId: 4, quantity: 3 }]);
  });

  it('starts empty when localStorage holds invalid JSON', () => {
    localStorage.setItem(CART_STORAGE_KEY, '{not json');

    const { result } = renderCart();

    expect(result.current.items).toEqual([]);
  });

  it('drops invalid and duplicate items from localStorage', () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        { productId: 1, quantity: 2 },
        { productId: 1, quantity: 5 },
        { productId: 2, quantity: 0 },
        { productId: 'x', quantity: 1 },
        { productId: 3, quantity: 1.5 },
        null,
      ]),
    );

    const { result } = renderCart();

    expect(result.current.items).toEqual([{ productId: 1, quantity: 2 }]);
  });

  it('empties the cart with clearCart', () => {
    const { result } = renderCart();

    act(() => result.current.addItem(1));
    act(() => result.current.clearCart());

    expect(result.current.items).toEqual([]);
    expect(storedCart()).toEqual([]);
  });
});
