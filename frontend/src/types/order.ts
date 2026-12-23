import type { CartItem } from './cart';

export interface CreateOrderInput {
  customerName: string;
  customerEmail: string;
  items: CartItem[];
}

export interface OrderItem {
  productId: number;
  productName: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED';

export interface Order {
  id: string;
  status: OrderStatus;
  customerName: string;
  customerEmail: string;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  items: OrderItem[];
}
