import crypto from 'crypto';

/**
 * Generates a random 4-digit PIN string (1000-9999) for table verification.
 */
export function generateTablePin(): string {
  return String(crypto.randomInt(1000, 10000));
}
