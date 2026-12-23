// All amounts are integer cents, so every calculation here is exact.

export const SHIPPING_FEE_CENTS = 500;
export const FREE_SHIPPING_THRESHOLD_CENTS = 5000;

export interface PricedLine {
  unitPriceCents: number;
  quantity: number;
}

export interface Totals {
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

export function calculateLineTotal({ unitPriceCents, quantity }: PricedLine): number {
  return unitPriceCents * quantity;
}

export function calculateShipping(subtotalCents: number): number {
  if (subtotalCents === 0 || subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) {
    return 0;
  }
  return SHIPPING_FEE_CENTS;
}

export function calculateTotals(lines: PricedLine[]): Totals {
  const subtotalCents = lines.reduce((sum, line) => sum + calculateLineTotal(line), 0);
  const shippingCents = calculateShipping(subtotalCents);
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}
