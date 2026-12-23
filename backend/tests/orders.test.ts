import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import type { ErrorResponseBody } from '../src/middleware/errorHandler.js';
import type { OrderDetails } from '../src/services/order.service.js';
import { resetDatabase } from './helpers/db.js';

const app = createApp();

// Dates arrive as ISO strings once the order has been serialised to JSON.
type OrderResponse = Omit<OrderDetails, 'createdAt'> & { createdAt: string };

const customer = { customerName: 'Ada Lovelace', customerEmail: 'ada@example.com' };

function createOrder(body: object) {
  return request(app).post('/api/orders').send(body);
}

describe('orders API', () => {
  beforeEach(async () => {
    await resetDatabase();
    await prisma.product.createMany({
      data: [
        { name: 'Keyboard', description: 'Mechanical', priceCents: 8999, stock: 5 },
        { name: 'Mouse', description: 'Wireless', priceCents: 2550, stock: 2 },
      ],
    });
  });

  describe('POST /api/orders', () => {
    it('creates an order with totals calculated on the server', async () => {
      const res = await createOrder({
        ...customer,
        items: [{ productId: 1, quantity: 2 }, { productId: 2, quantity: 1 }],
      });
      const order = res.body as OrderResponse;

      expect(res.status).toBe(201);
      expect(res.headers.location).toBe(`/api/orders/${order.id}`);
      expect(order).toMatchObject({
        ...customer,
        status: 'PENDING',
        subtotalCents: 20548,
        shippingCents: 0,
        totalCents: 20548,
        items: [
          { productId: 1, productName: 'Keyboard', unitPriceCents: 8999, quantity: 2, lineTotalCents: 17998 },
          { productId: 2, productName: 'Mouse', unitPriceCents: 2550, quantity: 1, lineTotalCents: 2550 },
        ],
      });
    });

    it('persists the order and its items', async () => {
      const res = await createOrder({ ...customer, items: [{ productId: 2, quantity: 1 }] });
      const { id } = res.body as OrderResponse;

      const saved = await prisma.order.findUnique({ where: { id }, include: { items: true } });

      expect(saved).toMatchObject({ subtotalCents: 2550, shippingCents: 500, totalCents: 3050 });
      expect(saved?.items).toHaveLength(1);
      expect(saved?.items[0]).toMatchObject({ productId: 2, productName: 'Mouse', unitPriceCents: 2550, quantity: 1 });
    });

    it('uses database prices and ignores prices sent by the client', async () => {
      const res = await createOrder({
        ...customer,
        items: [{ productId: 1, quantity: 1, priceCents: 1, unitPriceCents: 1, lineTotalCents: 1 }],
        subtotalCents: 1,
        totalCents: 1,
      });
      const order = res.body as OrderResponse;

      expect(res.status).toBe(201);
      expect(order.items[0]?.unitPriceCents).toBe(8999);
      expect(order).toMatchObject({ subtotalCents: 8999, shippingCents: 0, totalCents: 8999 });
    });

    it('rejects unknown products and saves nothing', async () => {
      const res = await createOrder({
        ...customer,
        items: [{ productId: 1, quantity: 1 }, { productId: 99, quantity: 1 }],
      });

      expect(res.status).toBe(404);
      expect((res.body as ErrorResponseBody).error.code).toBe('PRODUCT_NOT_FOUND');
      expect(await prisma.order.count()).toBe(0);
      expect(await prisma.orderItem.count()).toBe(0);
      // The keyboard's stock was decreased before the unknown product failed; the rollback must restore it.
      expect((await prisma.product.findUniqueOrThrow({ where: { id: 1 } })).stock).toBe(5);
    });

    it.each([
      ['a missing name', { customerEmail: 'ada@example.com', items: [{ productId: 1, quantity: 1 }] }],
      ['a blank name', { customerName: '   ', customerEmail: 'ada@example.com', items: [{ productId: 1, quantity: 1 }] }],
      ['an invalid email', { customerName: 'Ada', customerEmail: 'not-an-email', items: [{ productId: 1, quantity: 1 }] }],
      ['an empty cart', { ...customer, items: [] }],
    ])('rejects %s with 400 and saves nothing', async (_case, body) => {
      const res = await createOrder(body);

      expect(res.status).toBe(400);
      expect((res.body as ErrorResponseBody).error.code).toBe('VALIDATION_ERROR');
      expect(await prisma.order.count()).toBe(0);
    });
  });

  describe('inventory', () => {
    async function stockOf(productId: number) {
      const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
      return product.stock;
    }

    it('decreases stock by the ordered quantities', async () => {
      const res = await createOrder({
        ...customer,
        items: [{ productId: 1, quantity: 2 }, { productId: 2, quantity: 1 }],
      });

      expect(res.status).toBe(201);
      expect(await stockOf(1)).toBe(3);
      expect(await stockOf(2)).toBe(1);
    });

    it('rejects an order for more than the available stock and saves nothing', async () => {
      // Keyboard (id 1) is updated before Mouse (id 2) fails, so this proves the whole transaction rolls back.
      const res = await createOrder({
        ...customer,
        items: [{ productId: 1, quantity: 1 }, { productId: 2, quantity: 3 }],
      });
      const body = res.body as ErrorResponseBody;

      expect(res.status).toBe(409);
      expect(body.error.code).toBe('INSUFFICIENT_STOCK');
      expect(body.error.details).toEqual({ items: [{ productId: 2, requested: 3, available: 2 }] });
      expect(await prisma.order.count()).toBe(0);
      expect(await prisma.orderItem.count()).toBe(0);
      expect(await stockOf(1)).toBe(5);
      expect(await stockOf(2)).toBe(2);
    });

    it('rejects a sold-out product', async () => {
      await prisma.product.update({ where: { id: 2 }, data: { stock: 0 } });

      const res = await createOrder({ ...customer, items: [{ productId: 2, quantity: 1 }] });

      expect(res.status).toBe(409);
      expect((res.body as ErrorResponseBody).error.details).toEqual({
        items: [{ productId: 2, requested: 1, available: 0 }],
      });
    });

    it('lets exactly one of two simultaneous orders buy the last item', async () => {
      const lamp = await prisma.product.create({
        data: { name: 'Desk Lamp', description: 'LED', priceCents: 3999, stock: 1 },
      });
      const order = { ...customer, items: [{ productId: lamp.id, quantity: 1 }] };

      const responses = await Promise.all([createOrder(order), createOrder(order)]);

      expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
      expect(await stockOf(lamp.id)).toBe(0);
      expect(await prisma.order.count()).toBe(1);
    });

    it('never sells more than the stock when many orders arrive at once', async () => {
      const lamp = await prisma.product.create({
        data: { name: 'Desk Lamp', description: 'LED', priceCents: 3999, stock: 3 },
      });
      const order = { ...customer, items: [{ productId: lamp.id, quantity: 1 }] };

      const responses = await Promise.all(Array.from({ length: 8 }, () => createOrder(order)));

      expect(responses.filter((res) => res.status === 201)).toHaveLength(3);
      expect(responses.filter((res) => res.status === 409)).toHaveLength(5);
      expect(await stockOf(lamp.id)).toBe(0);
      expect(await prisma.order.count()).toBe(3);
    });
  });

  describe('GET /api/orders/:id', () => {
    it('returns an existing order', async () => {
      const created = (await createOrder({ ...customer, items: [{ productId: 1, quantity: 1 }] })).body as OrderResponse;

      const res = await request(app).get(`/api/orders/${created.id}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual(created);
    });

    it('keeps the name and price from the time of purchase', async () => {
      const created = (await createOrder({ ...customer, items: [{ productId: 1, quantity: 1 }] })).body as OrderResponse;
      await prisma.product.update({ where: { id: 1 }, data: { name: 'Keyboard v2', priceCents: 12000 } });

      const order = (await request(app).get(`/api/orders/${created.id}`)).body as OrderResponse;

      expect(order.items[0]).toMatchObject({ productName: 'Keyboard', unitPriceCents: 8999 });
      expect(order.totalCents).toBe(8999);
    });

    it('returns 404 for an order that does not exist', async () => {
      const res = await request(app).get('/api/orders/3f2a4c1e-8b7d-4e6f-9a0b-1c2d3e4f5a6b');

      expect(res.status).toBe(404);
      expect((res.body as ErrorResponseBody).error.code).toBe('ORDER_NOT_FOUND');
    });

    it('returns 400 for a malformed order id', async () => {
      const res = await request(app).get('/api/orders/not-a-uuid');

      expect(res.status).toBe(400);
      expect((res.body as ErrorResponseBody).error.code).toBe('VALIDATION_ERROR');
    });
  });
});
