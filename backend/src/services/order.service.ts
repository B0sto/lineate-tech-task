import { AppError } from '../errors/AppError.js';
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import type { CreateOrderInput } from '../schemas/order.schema.js';
import { priceCartItems } from './cart.service.js';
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
  // Prices are read and the order is written in one transaction,
  // so an order and its items are saved together or not at all.
  return prisma.$transaction(async (tx) => {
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

export async function getOrder(id: string): Promise<OrderDetails> {
  const order = await prisma.order.findUnique({ where: { id }, select: orderSelect });
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }
  return order;
}
