import { PrismaPg } from '@prisma/adapter-pg';
import { loadConfig } from '../config.js';
import { PrismaClient } from '../generated/prisma/client.js';

const adapter = new PrismaPg({ connectionString: loadConfig().DATABASE_URL });

// One shared client: each instance owns its own connection pool.
export const prisma = new PrismaClient({ adapter });
