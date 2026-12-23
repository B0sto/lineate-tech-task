import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AppError } from '../src/errors/AppError.js';
import { errorHandler, type ErrorResponseBody } from '../src/middleware/errorHandler.js';

function appThatThrows(error: unknown) {
  const app = express();
  app.get('/boom', () => {
    throw error;
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses the status, code and details of an AppError', async () => {
    const error = new AppError(409, 'INSUFFICIENT_STOCK', 'Not enough stock', { productId: 1 });

    const res = await request(appThatThrows(error)).get('/boom');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'INSUFFICIENT_STOCK', message: 'Not enough stock', details: { productId: 1 } },
    });
  });

  it('turns a ZodError into a 400 with field paths', async () => {
    const result = z.object({ quantity: z.number().int().positive() }).safeParse({ quantity: -1 });
    if (result.success) throw new Error('expected validation to fail');

    const res = await request(appThatThrows(result.error)).get('/boom');
    const body = res.body as ErrorResponseBody;

    expect(res.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toEqual([{ path: 'quantity', message: result.error.issues[0]?.message }]);
  });

  it('hides the details of unexpected errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(appThatThrows(new Error('connection to db at 10.0.0.5 failed'))).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
  });
});
