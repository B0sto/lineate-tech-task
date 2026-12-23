import { AppError } from '../errors/AppError.js';
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import type { CartItemInput } from '../schemas/cart.schema.js';
import { calculateLineTotal, calculateTotals, type Totals } from './pricing.service.js';

export interface PricedCartItem {
  productId: number;
  name: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  availableStock: number;
}

export interface CartQuote extends Totals {
  items: PricedCartItem[];
}

/**
 * Prices items from current database prices, in the order they were given.
 * Accepts a transaction client so order creation reads prices inside its own transaction.
 */
export async function priceCartItems(
  db: Prisma.TransactionClient,
  items: CartItemInput[],
): Promise<PricedCartItem[]> {
  const products = await db.product.findMany({
    where: { id: { in: items.map((item) => item.productId) } },
    select: { id: true, name: true, priceCents: true, stock: true },
  });
  const productsById = new Map(products.map((product) => [product.id, product]));

  const lines: PricedCartItem[] = [];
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
    throw productNotFoundError(missingProductIds);
  }

  return lines;
}

// The client uses the ids to drop stale items from a saved cart.
export function productNotFoundError(productIds: number[]): AppError {
  return new AppError(404, 'PRODUCT_NOT_FOUND', 'Some products in the cart no longer exist', { productIds });
}

/**
 * Prices a cart without saving anything. It reports stock but does not reserve it:
 * the authoritative stock check happens when the order is created.
 */
export async function quoteCart(items: CartItemInput[]): Promise<CartQuote> {
  const lines = await priceCartItems(prisma, items);
  return { items: lines, ...calculateTotals(lines) };
}
