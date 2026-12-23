import type { CreateOrderInput, Order } from '../types/order';
import { getJson, postJson } from './client';

export function createOrder(input: CreateOrderInput): Promise<Order> {
  return postJson<Order>('/orders', input);
}

export function fetchOrder(orderId: string): Promise<Order> {
  return getJson<Order>(`/orders/${encodeURIComponent(orderId)}`);
}
