import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? 'postgresql://shop:shop@localhost:5433/shop_test';

export default defineConfig({
  test: {
    // The app reads DATABASE_URL, so tests point it at the separate test database.
    env: { DATABASE_URL: testDatabaseUrl },
    globalSetup: './tests/globalSetup.ts',
    setupFiles: './tests/setup.ts',
    // Test files share one database and reset it between tests, so they must run one at a time.
    fileParallelism: false,
  },
});
