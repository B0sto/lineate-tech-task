import { AppError } from '../errors/AppError.js';
import { prisma } from '../lib/prisma.js';
import type { CartItemInput } from '../schemas/cart.schema.js';
import { calculateLineTotal, calculateTotals, type Totals } from './pricing.service.js';

export interface QuoteLine {
  productId: number;
  name: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  availableStock: number;
}

export interface CartQuote extends Totals {
  items: QuoteLine[];
}

/**
 * Prices a cart from current database prices. It reports stock but does not
 * reserve it: the authoritative stock check happens when the order is created.
 */
export async function quoteCart(items: CartItemInput[]): Promise<CartQuote> {
  const products = await prisma.product.findMany({
    where: { id: { in: items.map((item) => item.productId) } },
    select: { id: true, name: true, priceCents: true, stock: true },
  });
  const productsById = new Map(products.map((product) => [product.id, product]));

  const lines: QuoteLine[] = [];
  const missingProductIds: number[] = [];

  for (const item of items) {
    const product = productsById.get(item.productId);
    if (!product) {
      missingProductIds.push(item.productId);
      continue;
    }
    const unitPriceCents = product.priceCents;
    lines.push({
      productId: product.id,
      name: product.name,
      unitPriceCents,
      quantity: item.quantity,
      lineTotalCents: calculateLineTotal({ unitPriceCents, quantity: item.quantity }),
      availableStock: product.stock,
    });
  }

  if (missingProductIds.length > 0) {
    // The client can use the ids to drop stale items from a saved cart.
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Some products in the cart no longer exist', {
      productIds: missingProductIds,
    });
  }

  return { items: lines, ...calculateTotals(lines) };
}
