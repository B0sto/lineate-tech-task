import type { CartItem } from '../types/cart';

// Mirrors the backend limit, so the UI never builds a cart the API would reject.
export const MAX_QUANTITY_PER_ITEM = 99;

export type CartAction =
  | { type: 'add'; productId: number; quantity: number }
  | { type: 'setQuantity'; productId: number; quantity: number }
  | { type: 'remove'; productId: number }
  | { type: 'clear' };

export function cartReducer(items: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case 'add': {
      const existing = items.find((item) => item.productId === action.productId);
      if (!existing) {
        return [...items, { productId: action.productId, quantity: clampQuantity(action.quantity) }];
      }
      return items.map((item) =>
        item.productId === action.productId
          ? { ...item, quantity: clampQuantity(item.quantity + action.quantity) }
          : item,
      );
    }
    case 'setQuantity':
      return items.map((item) =>
        item.productId === action.productId ? { ...item, quantity: clampQuantity(action.quantity) } : item,
      );
    case 'remove':
      return items.filter((item) => item.productId !== action.productId);
    case 'clear':
      return [];
  }
}

// Removing an item is an explicit action, so quantities never drop below 1 here.
function clampQuantity(quantity: number): number {
  return Math.min(Math.max(Math.trunc(quantity), 1), MAX_QUANTITY_PER_ITEM);
}
