import { prisma } from '../lib/prisma.js';

// Sold-out products are still listed so the catalog can show them as unavailable.
export function listProducts() {
  return prisma.product.findMany({
    select: { id: true, name: true, description: true, priceCents: true, stock: true },
    orderBy: { id: 'asc' },
  });
}
