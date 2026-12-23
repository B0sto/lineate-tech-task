import type { CartItem, CartQuote } from '../types/cart';
import { postJson } from './client';

export function fetchCartQuote(items: CartItem[]): Promise<CartQuote> {
  return postJson<CartQuote>('/cart/quote', { items });
}
