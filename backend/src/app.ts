import 'dotenv/config';
import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import routes from './routes';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';
import { compressResponse } from './middleware/compressResponse';
import { ApiError } from './utils/ApiError';

dotenv.config();

const app: Application = express();

// Security middleware
app.use(helmet());

// CORS
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(o => o.trim())
  : ['http://localhost:5173', 'http://localhost:3000'];

const isProduction = process.env.NODE_ENV === 'production';

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);
    if (
      (!isProduction && (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:'))) ||
      allowedOrigins.includes(origin) ||
      origin === 'https://restraunt-ms.vercel.app' ||
      (!process.env.CORS_ORIGIN && origin.endsWith('.vercel.app')) ||
      (!isProduction && process.env.CORS_ORIGIN === '*')
    ) {
      return callback(null, true);
    }
    return callback(new ApiError(403, `Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
}));

// Global rate limit (disabled in development, configurable via RATE_LIMIT_MAX in production)
app.use(rateLimiter(15 * 60 * 1000, 5000, true));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Response compression (zero-dependency gzip for JSON/text >= 1KB)
app.use(compressResponse);

// Routes
app.use('/api', routes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

// Error handler (must be last)
app.use(errorHandler);

export default app;
