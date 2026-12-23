import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getJson, postJson } from './client';

function mockFetch(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

async function catchError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
  }
  throw new Error('Expected an ApiError to be thrown');
}

describe('api client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('prefixes paths with /api and returns the parsed JSON', async () => {
    const fetchMock = mockFetch(jsonResponse([{ id: 1 }]));

    await expect(getJson('/products')).resolves.toEqual([{ id: 1 }]);
    expect(fetchMock).toHaveBeenCalledWith('/api/products', undefined);
  });

  it('sends a JSON body with POST', async () => {
    const fetchMock = mockFetch(jsonResponse({ ok: true }));

    await postJson('/cart/quote', { items: [] });

    expect(fetchMock).toHaveBeenCalledWith('/api/cart/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [] }),
    });
  });

  it('turns a backend error response into an ApiError with its code and details', async () => {
    mockFetch(
      jsonResponse({ error: { code: 'INSUFFICIENT_STOCK', message: 'Not enough stock', details: { productId: 8 } } }, 409),
    );

    const error = await catchError(postJson('/orders', {}));

    expect(error).toMatchObject({ status: 409, code: 'INSUFFICIENT_STOCK', message: 'Not enough stock' });
    expect(error.details).toEqual({ productId: 8 });
  });

  it('handles error responses that are not JSON', async () => {
    mockFetch(new Response('<html>Bad Gateway</html>', { status: 502 }));

    const error = await catchError(getJson('/products'));

    expect(error).toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' });
  });

  it('reports a network failure as NETWORK_ERROR', async () => {
    mockFetch(new TypeError('Failed to fetch'));

    const error = await catchError(getJson('/products'));

    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});
