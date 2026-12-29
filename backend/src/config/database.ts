import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' && process.env.PRISMA_LOG_QUERIES === 'true'
    ? ['query', 'error', 'warn']
    : ['error', 'warn'],
  transactionOptions: {
    // Allow sufficient window for interactive transactions over remote Postgres (e.g., Supabase pooler)
    maxWait: 10000,
    timeout: 25000,
  },
});

export default prisma;
