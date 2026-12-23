import { describe, expect, it } from 'vitest';
import {
  calculateLineTotal,
  calculateShipping,
  calculateTotals,
  FREE_SHIPPING_THRESHOLD_CENTS,
  SHIPPING_FEE_CENTS,
} from '../src/services/pricing.service.js';

describe('pricing.service', () => {
  it('multiplies unit price by quantity for a line total', () => {
    expect(calculateLineTotal({ unitPriceCents: 1999, quantity: 3 })).toBe(5997);
  });

  it('charges shipping below the free shipping threshold', () => {
    expect(calculateShipping(FREE_SHIPPING_THRESHOLD_CENTS - 1)).toBe(SHIPPING_FEE_CENTS);
  });

  it('ships for free from the threshold upwards', () => {
    expect(calculateShipping(FREE_SHIPPING_THRESHOLD_CENTS)).toBe(0);
    expect(calculateShipping(FREE_SHIPPING_THRESHOLD_CENTS + 1)).toBe(0);
  });

  it('does not charge shipping for an empty cart', () => {
    expect(calculateTotals([])).toEqual({ subtotalCents: 0, shippingCents: 0, totalCents: 0 });
  });

  it('adds shipping to the subtotal when the subtotal is below the threshold', () => {
    const totals = calculateTotals([
      { unitPriceCents: 1050, quantity: 2 },
      { unitPriceCents: 999, quantity: 1 },
    ]);

    expect(totals).toEqual({ subtotalCents: 3099, shippingCents: 500, totalCents: 3599 });
  });

  it('recalculates totals when a quantity changes', () => {
    const before = calculateTotals([{ unitPriceCents: 2000, quantity: 1 }]);
    const after = calculateTotals([{ unitPriceCents: 2000, quantity: 3 }]);

    expect(before).toEqual({ subtotalCents: 2000, shippingCents: 500, totalCents: 2500 });
    expect(after).toEqual({ subtotalCents: 6000, shippingCents: 0, totalCents: 6000 });
  });
});
