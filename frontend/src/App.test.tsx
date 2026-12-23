import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchProducts } from './api/products';
import { renderApp } from './test/renderApp';

vi.mock('./api/products', () => ({ fetchProducts: vi.fn() }));

describe('App routing', () => {
  beforeEach(() => {
    vi.mocked(fetchProducts).mockResolvedValue([]);
  });

  it('shows the catalog on the home page', async () => {
    renderApp('/');

    expect(screen.getByRole('heading', { name: 'Products' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart, 0 items' })).toHaveAttribute('href', '/cart');
    expect(await screen.findByText('No products available right now.')).toBeInTheDocument();
  });

  it('shows the cart page', () => {
    renderApp('/cart');

    expect(screen.getByRole('heading', { name: 'Your cart' })).toBeInTheDocument();
  });

  it('shows a not found page for unknown routes', () => {
    renderApp('/does-not-exist');

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});
