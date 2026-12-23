import { execSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';

export default function setup(project: TestProject): void {
  const databaseUrl = project.config.env.DATABASE_URL;

  // Tests truncate tables, so refuse to run against anything that is not clearly a test database.
  if (!databaseUrl || !new URL(databaseUrl).pathname.endsWith('_test')) {
    throw new Error(`Refusing to run tests: "${databaseUrl}" is not a *_test database.`);
  }

  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
  });
}
