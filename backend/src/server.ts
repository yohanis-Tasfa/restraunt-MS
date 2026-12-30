import 'dotenv/config';
import { validateEnv } from './config/env';
import app from './app';
import prisma from './config/database';
import { createServer } from 'http';
import { websocketService } from './services/websocket.service';

// Fail fast if critical environment variables are missing
validateEnv();

// Server configuration
const PORT = process.env.PORT || 3000;

// Create HTTP server
const httpServer = createServer(app);

// Initialize WebSocket
websocketService.initialize(httpServer);

// Keep connections alive longer than typical reverse-proxy idle timeouts (e.g. Render/Nginx)
httpServer.keepAliveTimeout = 65_000;
httpServer.headersTimeout = 66_000;

const server = httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 API: http://localhost:${PORT}/api`);
  console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
  console.log(`❤️  Health check: http://localhost:${PORT}/api/health`);

  // Pre-warm Prisma connection pool so the first public menu request avoids initial handshake delay
  prisma
    .$connect()
    .catch((err) =>
      console.warn('Initial Prisma warm-up connection failed (will retry on request):', err?.message || err)
    );
});

let isShuttingDown = false;
async function gracefulShutdown(signal: string, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} signal received: closing HTTP server`);

  const forceTimer = setTimeout(() => {
    console.error('Forced shutdown after 10s timeout');
    process.exit(exitCode || 1);
  }, 10_000);
  forceTimer.unref();

  server.close(async () => {
    console.log('HTTP server closed');
    try {
      await prisma.$disconnect();
      console.log('Database connection closed');
    } finally {
      clearTimeout(forceTimer);
      process.exit(exitCode);
    }
  });
}

process.on('SIGTERM', () => {
  void gracefulShutdown('SIGTERM', 0);
});

process.on('SIGINT', () => {
  void gracefulShutdown('SIGINT', 0);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err: Error) => {
  console.error('Unhandled Rejection:', err.message);
  console.error(err.stack);
  void gracefulShutdown('unhandledRejection', 1);
});
