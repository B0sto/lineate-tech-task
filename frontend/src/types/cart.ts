/** What the browser stores and sends: never a price, only what and how many. */
export interface CartItem {
  productId: number;
  quantity: number;
}

export interface CartQuoteLine {
  productId: number;
  name: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  availableStock: number;
}

export interface CartQuote {
  items: CartQuoteLine[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}
