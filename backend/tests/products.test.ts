import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';

const app = createApp();

describe('GET /api/products', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('returns all products ordered by id, including sold-out ones', async () => {
    await prisma.product.createMany({
      data: [
        { name: 'Keyboard', description: 'Mechanical', priceCents: 8999, stock: 3 },
        { name: 'Mouse', description: 'Wireless', priceCents: 2550, stock: 0 },
      ],
    });

    const res = await request(app).get('/api/products');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { id: 1, name: 'Keyboard', description: 'Mechanical', priceCents: 8999, stock: 3 },
      { id: 2, name: 'Mouse', description: 'Wireless', priceCents: 2550, stock: 0 },
    ]);
  });

  it('returns an empty list when there are no products', async () => {
    const res = await request(app).get('/api/products');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});
