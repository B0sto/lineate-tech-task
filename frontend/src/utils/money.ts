const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

// Dividing by 100 happens only for display; all arithmetic stays in integer cents.
export function formatPrice(cents: number): string {
  return usd.format(cents / 100);
}
