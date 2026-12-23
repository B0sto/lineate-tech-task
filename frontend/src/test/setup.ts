import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest globals are off, so React Testing Library cannot clean up between tests by itself.
afterEach(() => {
  cleanup();
  // The cart is persisted, so a test must never see the previous test's cart.
  localStorage.clear();
});
