import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { prisma } from './lib/prisma.js';

const config = loadConfig();

const server = createApp().listen(config.PORT, (error) => {
  if (error) {
    throw error;
  }
  console.log(`API listening on http://localhost:${config.PORT}`);
});

// Let in-flight requests finish and release DB connections before exiting.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    });
  });
}
