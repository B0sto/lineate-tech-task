import { prisma } from '../../src/lib/prisma.js';

export async function resetDatabase(): Promise<void> {
  await prisma.$executeRaw`TRUNCATE TABLE products RESTART IDENTITY CASCADE`;
}
