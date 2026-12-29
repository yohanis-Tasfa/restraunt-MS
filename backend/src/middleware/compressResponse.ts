import { Request, Response, NextFunction } from 'express';
import zlib from 'zlib';

const COMPRESSIBLE_CONTENT_TYPE = /^(application\/json|text\/|application\/javascript)/i;
const MIN_COMPRESS_BYTES = 1024;

/**
 * Lightweight zero-dependency gzip compression middleware for JSON and text responses.
 * Cuts large list payloads (e.g. menu items, orders, reports) by ~70-85% over slow networks.
 */
export function compressResponse(req: Request, res: Response, next: NextFunction): void {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip') || req.method === 'HEAD') {
    next();
    return;
  }

  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      return originalJson(body);
    }

    const serialized = JSON.stringify(body);
    const rawBuffer = Buffer.from(serialized, 'utf8');
    if (rawBuffer.length < MIN_COMPRESS_BYTES) {
      return originalJson(body);
    }

    const contentType = String(res.getHeader('Content-Type') || 'application/json; charset=utf-8');
    if (!COMPRESSIBLE_CONTENT_TYPE.test(contentType)) {
      return originalJson(body);
    }

    zlib.gzip(rawBuffer, { level: zlib.constants.Z_BEST_SPEED }, (err, compressed) => {
      if (err || res.headersSent) {
        originalJson(body);
        return;
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', String(compressed.length));
      res.end(compressed);
    });

    return res;
  }) as Response['json'];

  next();
}

/**
 * Sets short public Cache-Control headers for unauthenticated GET requests
 * so landing-page and QR-menu reads stay fast while admin mutations stay fresh.
 */
export function publicReadCache(maxAgeSeconds = 15, swrSeconds = 60) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method === 'GET' && !req.headers.authorization) {
      res.setHeader(
        'Cache-Control',
        `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${swrSeconds}`
      );
    } else if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  };
}
