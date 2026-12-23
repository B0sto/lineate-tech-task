import { prisma } from '../../src/lib/prisma.js';

export async function resetDatabase(): Promise<void> {
  await prisma.$executeRaw`TRUNCATE TABLE order_items, orders, products RESTART IDENTITY CASCADE`;
}
