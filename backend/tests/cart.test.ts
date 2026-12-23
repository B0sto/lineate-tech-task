import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import type { ErrorResponseBody } from '../src/middleware/errorHandler.js';
import type { CartQuote } from '../src/services/cart.service.js';
import { resetDatabase } from './helpers/db.js';

const app = createApp();

function quote(body: unknown) {
  return request(app).post('/api/cart/quote').send(body as object);
}

describe('POST /api/cart/quote', () => {
  beforeEach(async () => {
    await resetDatabase();
    await prisma.product.createMany({
      data: [
        { name: 'Keyboard', description: 'Mechanical', priceCents: 8999, stock: 5 },
        { name: 'Mouse', description: 'Wireless', priceCents: 2550, stock: 2 },
      ],
    });
  });

  it('prices each line and the cart from database prices', async () => {
    const res = await quote({ items: [{ productId: 1, quantity: 2 }, { productId: 2, quantity: 1 }] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      items: [
        { productId: 1, name: 'Keyboard', unitPriceCents: 8999, quantity: 2, lineTotalCents: 17998, availableStock: 5 },
        { productId: 2, name: 'Mouse', unitPriceCents: 2550, quantity: 1, lineTotalCents: 2550, availableStock: 2 },
      ],
      subtotalCents: 20548,
      shippingCents: 0,
      totalCents: 20548,
    });
  });

  it('adds shipping when the subtotal is below the free shipping threshold', async () => {
    const res = await quote({ items: [{ productId: 2, quantity: 1 }] });
    const body = res.body as CartQuote;

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ subtotalCents: 2550, shippingCents: 500, totalCents: 3050 });
  });

  it('recalculates totals when a quantity changes', async () => {
    const one = (await quote({ items: [{ productId: 2, quantity: 1 }] })).body as CartQuote;
    const two = (await quote({ items: [{ productId: 2, quantity: 2 }] })).body as CartQuote;

    expect(one).toMatchObject({ subtotalCents: 2550, shippingCents: 500, totalCents: 3050 });
    expect(two).toMatchObject({ subtotalCents: 5100, shippingCents: 0, totalCents: 5100 });
  });

  it('ignores prices sent by the client', async () => {
    const res = await quote({
      items: [{ productId: 1, quantity: 1, priceCents: 1, unitPriceCents: 1 }],
      totalCents: 1,
    });
    const body = res.body as CartQuote;

    expect(res.status).toBe(200);
    expect(body.items[0]?.unitPriceCents).toBe(8999);
    expect(body.totalCents).toBe(8999);
  });

  it('returns 404 with the ids of products that do not exist', async () => {
    const res = await quote({ items: [{ productId: 1, quantity: 1 }, { productId: 99, quantity: 1 }] });
    const body = res.body as ErrorResponseBody;

    expect(res.status).toBe(404);
    expect(body.error.code).toBe('PRODUCT_NOT_FOUND');
    expect(body.error.details).toEqual({ productIds: [99] });
  });

  it.each([
    ['an empty cart', { items: [] }],
    ['a zero quantity', { items: [{ productId: 1, quantity: 0 }] }],
    ['a fractional quantity', { items: [{ productId: 1, quantity: 1.5 }] }],
    ['a quantity above the limit', { items: [{ productId: 1, quantity: 100 }] }],
    ['a product listed twice', { items: [{ productId: 1, quantity: 1 }, { productId: 1, quantity: 2 }] }],
    ['a missing items field', {}],
  ])('rejects %s with 400', async (_case, body) => {
    const res = await quote(body);

    expect(res.status).toBe(400);
    expect((res.body as ErrorResponseBody).error.code).toBe('VALIDATION_ERROR');
  });
});
