import type { Prisma } from '../src/generated/prisma/client.js';
import { prisma } from '../src/lib/prisma.js';

// Stock levels are varied on purpose: one product has a single item left and
// one is sold out, so inventory handling is visible in the UI right away.
const products: Prisma.ProductCreateManyInput[] = [
  { name: 'Wireless Headphones', description: 'Over-ear Bluetooth headphones with 30-hour battery life.', priceCents: 12999, stock: 15 },
  { name: 'Mechanical Keyboard', description: 'Tenkeyless keyboard with hot-swappable tactile switches.', priceCents: 8999, stock: 20 },
  { name: 'Ergonomic Mouse', description: 'Vertical wireless mouse that reduces wrist strain.', priceCents: 3499, stock: 40 },
  { name: '27" 4K Monitor', description: 'IPS panel with USB-C power delivery and slim bezels.', priceCents: 32999, stock: 5 },
  { name: 'USB-C Hub', description: '7-in-1 hub with HDMI, SD card reader and 100W passthrough.', priceCents: 2999, stock: 50 },
  { name: 'Laptop Stand', description: 'Adjustable aluminium stand for laptops up to 17 inches.', priceCents: 4599, stock: 25 },
  { name: 'HD Webcam', description: '1080p webcam with dual microphones and a privacy cover.', priceCents: 5999, stock: 10 },
  { name: 'Desk Lamp', description: 'Dimmable LED lamp with adjustable colour temperature.', priceCents: 3999, stock: 1 },
  { name: 'Portable SSD 1TB', description: 'Pocket-sized drive with read speeds up to 1050 MB/s.', priceCents: 10999, stock: 8 },
  { name: 'Noise-Cancelling Earbuds', description: 'True wireless earbuds with active noise cancellation.', priceCents: 14999, stock: 0 },
];

async function seed(): Promise<void> {
  // Re-running the seed must not duplicate the catalog or reset stock that orders already used.
  const existing = await prisma.product.count();
  if (existing > 0) {
    console.log(`Seed skipped: ${existing} products already exist.`);
    return;
  }

  await prisma.product.createMany({ data: products });
  console.log(`Seeded ${products.length} products.`);
}

try {
  await seed();
} finally {
  await prisma.$disconnect();
}
