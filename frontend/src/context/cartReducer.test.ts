import { describe, expect, it } from 'vitest';
import { cartReducer, MAX_QUANTITY_PER_ITEM } from './cartReducer';

describe('cartReducer', () => {
  it('adds a new product to the cart', () => {
    const items = cartReducer([], { type: 'add', productId: 1, quantity: 2 });

    expect(items).toEqual([{ productId: 1, quantity: 2 }]);
  });

  it('increases the quantity when the product is already in the cart', () => {
    const items = cartReducer([{ productId: 1, quantity: 2 }], { type: 'add', productId: 1, quantity: 3 });

    expect(items).toEqual([{ productId: 1, quantity: 5 }]);
  });

  it('never goes above the maximum quantity per item', () => {
    const items = cartReducer([{ productId: 1, quantity: 98 }], { type: 'add', productId: 1, quantity: 5 });

    expect(items).toEqual([{ productId: 1, quantity: MAX_QUANTITY_PER_ITEM }]);
  });

  it('changes the quantity of one item and leaves the others alone', () => {
    const items = cartReducer(
      [
        { productId: 1, quantity: 1 },
        { productId: 2, quantity: 1 },
      ],
      { type: 'setQuantity', productId: 2, quantity: 4 },
    );

    expect(items).toEqual([
      { productId: 1, quantity: 1 },
      { productId: 2, quantity: 4 },
    ]);
  });

  it('keeps quantities between 1 and the maximum', () => {
    const start = [{ productId: 1, quantity: 3 }];

    expect(cartReducer(start, { type: 'setQuantity', productId: 1, quantity: 0 })).toEqual([{ productId: 1, quantity: 1 }]);
    expect(cartReducer(start, { type: 'setQuantity', productId: 1, quantity: 500 })).toEqual([
      { productId: 1, quantity: MAX_QUANTITY_PER_ITEM },
    ]);
  });

  it('ignores a quantity change for a product that is not in the cart', () => {
    const start = [{ productId: 1, quantity: 3 }];

    expect(cartReducer(start, { type: 'setQuantity', productId: 2, quantity: 5 })).toEqual(start);
  });

  it('removes an item', () => {
    const items = cartReducer(
      [
        { productId: 1, quantity: 1 },
        { productId: 2, quantity: 1 },
      ],
      { type: 'remove', productId: 1 },
    );

    expect(items).toEqual([{ productId: 2, quantity: 1 }]);
  });

  it('clears the cart', () => {
    expect(cartReducer([{ productId: 1, quantity: 1 }], { type: 'clear' })).toEqual([]);
  });
});
