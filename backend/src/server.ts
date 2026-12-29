import 'dotenv/config';
import app from './app';
import prisma from './config/database';
import { createServer } from 'http';
import { websocketService } from './services/websocket.service';

// Server configuration
const PORT = process.env.PORT || 3000;

// Create HTTP server
const httpServer = createServer(app);

// Initialize WebSocket
websocketService.initialize(httpServer);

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

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(async () => {
    console.log('HTTP server closed');
    await prisma.$disconnect();
    console.log('Database connection closed');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  console.log('SIGINT signal received: closing HTTP server');
  server.close(async () => {
    console.log('HTTP server closed');
    await prisma.$disconnect();
    console.log('Database connection closed');
    process.exit(0);
  });
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err: Error) => {
  console.error('Unhandled Rejection:', err.message);
  console.error(err.stack);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(1);
  });
});
