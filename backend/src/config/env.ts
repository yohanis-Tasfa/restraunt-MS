/**
 * Validates required environment variables once at server boot.
 * Keeps startup failures explicit instead of crashing on first request.
 */
export function validateEnv(): void {
  const required = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET'] as const;
  const missing = required.filter((key) => !process.env[key]?.trim());

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. Check backend/.env before starting the server.`
    );
  }

  if (process.env.NODE_ENV === 'production') {
    if (!process.env.CORS_ORIGIN?.trim() || process.env.CORS_ORIGIN.trim() === '*') {
      console.warn(
        '[env] Warning: CORS_ORIGIN is unset or wildcard "*" in production. Set explicit allowed frontend origins.'
      );
    }
    if (!process.env.FRONTEND_URL?.trim()) {
      console.warn(
        '[env] Warning: FRONTEND_URL is unset in production. QR links and password reset emails may point to localhost.'
      );
    }
  }
}
