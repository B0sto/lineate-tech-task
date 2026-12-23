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

export interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  items: OrderItem[];
}
