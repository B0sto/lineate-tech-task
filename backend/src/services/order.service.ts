import { AppError } from '../errors/AppError.js';
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import type { CartItemInput } from '../schemas/cart.schema.js';
import type { CreateOrderInput } from '../schemas/order.schema.js';
import { priceCartItems, productNotFoundError } from './cart.service.js';
import { calculateTotals } from './pricing.service.js';

const orderSelect = {
  id: true,
  status: true,
  customerName: true,
  customerEmail: true,
  subtotalCents: true,
  shippingCents: true,
  totalCents: true,
  createdAt: true,
  items: {
    select: { productId: true, productName: true, unitPriceCents: true, quantity: true, lineTotalCents: true },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.OrderSelect;

export type OrderDetails = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;

export function createOrder(input: CreateOrderInput): Promise<OrderDetails> {
  // Stock update, pricing and the order rows share one transaction:
  // if any step fails, nothing is saved and no stock is taken.
  return prisma.$transaction(async (tx) => {
    await reserveStock(tx, input.items);
    // The rows are now locked by this transaction, so the prices read here cannot change before commit.
    const lines = await priceCartItems(tx, input.items);
    const totals = calculateTotals(lines);

    return tx.order.create({
      data: {
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        ...totals,
        items: {
          create: lines.map((line) => ({
            productId: line.productId,
            productName: line.name,
            unitPriceCents: line.unitPriceCents,
            quantity: line.quantity,
            lineTotalCents: line.lineTotalCents,
          })),
        },
      },
      select: orderSelect,
    });
  });
}

/**
 * Decreases stock with a conditional update (`stock >= quantity`). The UPDATE locks the row, so a
 * concurrent order for the same product waits, then re-checks the condition against the new stock.
 * That is why two orders can never both take the last item.
 */
async function reserveStock(tx: Prisma.TransactionClient, items: CartItemInput[]): Promise<void> {
  // Locking rows in the same order (by product id) keeps two multi-item orders from deadlocking.
  const sortedItems = [...items].sort((a, b) => a.productId - b.productId);
  const failedItems: CartItemInput[] = [];

  for (const item of sortedItems) {
    const { count } = await tx.product.updateMany({
      where: { id: item.productId, stock: { gte: item.quantity } },
      data: { stock: { decrement: item.quantity } },
    });
    if (count === 0) {
      failedItems.push(item);
    }
  }

  if (failedItems.length === 0) return;

  // No row matched: either the product does not exist or it has too little stock.
  const products = await tx.product.findMany({
    where: { id: { in: failedItems.map((item) => item.productId) } },
    select: { id: true, stock: true },
  });
  const stockById = new Map(products.map((product) => [product.id, product.stock]));

  const missingIds = failedItems.filter((item) => !stockById.has(item.productId)).map((item) => item.productId);
  if (missingIds.length > 0) {
    throw productNotFoundError(missingIds);
  }

  throw new AppError(409, 'INSUFFICIENT_STOCK', 'Some items in your cart do not have enough stock', {
    items: failedItems.map((item) => ({
      productId: item.productId,
      requested: item.quantity,
      available: stockById.get(item.productId) ?? 0,
    })),
  });
}

export async function getOrder(id: string): Promise<OrderDetails> {
  const order = await prisma.order.findUnique({ where: { id }, select: orderSelect });
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }
  return order;
}
