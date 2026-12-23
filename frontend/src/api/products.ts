import type { Product } from '../types/product';
import { getJson } from './client';

export function fetchProducts(): Promise<Product[]> {
  return getJson<Product[]>('/products');
}
