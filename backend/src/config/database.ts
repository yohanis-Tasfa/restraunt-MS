import { PrismaClient } from '@prisma/client';

/**
 * Ensures remote Postgres URLs (e.g. Supabase pooler) have sufficient connect/pool timeouts
 * so high-latency TLS handshakes don't fail prematurely with P1001.
 */
function buildDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;

  try {
    const parsed = new URL(raw);
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '30');
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '30');
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}

const resolvedDatabaseUrl = buildDatabaseUrl();

const prisma = new PrismaClient({
  ...(resolvedDatabaseUrl ? { datasources: { db: { url: resolvedDatabaseUrl } } } : {}),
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
