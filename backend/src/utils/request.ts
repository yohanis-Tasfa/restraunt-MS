import { Request } from 'express';

/**
 * Normalize an Express route parameter or string-like value to a single string.
 * Express 5 types route params as `string | string[]`.
 */
export function getParam(req: Request, key: string, fallback = ''): string {
  const value = req.params[key];
  if (Array.isArray(value)) {
    return value[0] ?? fallback;
  }
  return value ?? fallback;
}
