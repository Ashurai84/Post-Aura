import './config/loadEnv';
import express from 'express';
import cors from 'cors';
import backendRoutes from './routes';
import { connectDB } from './config/db';
import { securityHeaders } from './middleware/securityHeaders';
import { sanitizeResponse } from './middleware/sanitizeResponse';
import { globalRateLimiter, adminRateLimiter } from './middleware/rateLimiter';
import { startScheduler } from './scheduler';
import { warmGlobalTrends } from './services/trendEngine';
import { logError } from './services/monitor.service';

// ✅ SAFETY: Prevent unhandled errors from crashing the server
process.on('unhandledRejection', (reason) => {
  console.error('[FATAL] Unhandled Rejection:', reason);
});
process.on('uncaughtException', (error) => {
  console.error('[FATAL] Uncaught Exception:', error);
  // Don't exit — let the server keep running
});

const app = express();
const PORT = process.env.PORT || 8000;

// ✅ SECURITY: Trust first reverse proxy (Render / Netlify / Cloudflare)
app.set('trust proxy', 1);

// ✅ SECURITY: Define allowed CORS origins
const ALLOWED_ORIGINS = Array.from(
  new Set([
    "http://localhost:3000",
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    "https://postaura.dev",
    "https://www.postaura.dev",
    "https://post-aura-frontend.netlify.app",
    "https://post-aura-admin.netlify.app",
    ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL.replace(/\/$/, "")] : []),
    ...(process.env.ADMIN_URL ? [process.env.ADMIN_URL.replace(/\/$/, "")] : []),
  ])
);

app.use(cors({
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`[SECURITY] Blocked CORS request from origin: ${origin}`);
      callback(new Error('CORS not allowed'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400 // 24 hours
}));

// ✅ SECURITY: Remove server fingerprint
app.disable('x-powered-by');

// ✅ SECURITY: Payload size limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// ✅ SECURITY: Apply security headers to all responses
app.use(securityHeaders);

// ✅ SECURITY: Sanitize all responses (remove sensitive fields)
app.use(sanitizeResponse);

// ✅ SECURITY: Rate limiting
app.use(globalRateLimiter.middleware());

// ✅ SECURITY: Stricter rate limits for admin endpoints
app.use('/api/admin', adminRateLimiter.middleware());

// ✅ SECURITY: Log suspicious activity
app.use((req, _res, next) => {
  if (req.path.includes('/admin')) {
    console.log(`[AUDIT] ${req.method} ${req.path} from ${req.ip} | User-Agent: ${req.get('user-agent')}`);
  }
  next();
});

app.use("/api", backendRoutes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// ✅ SECURITY: 404 handler (don't leak route info)
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ✅ SECURITY: Error handler (don't leak stack traces in production)
app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(`[ERROR] ${err.message}`);
  
  const isDev = process.env.NODE_ENV === 'development';
  const statusCode = err.status || 500;
  
  // Log the error to MongoDB Atlas for monitoring
  logError({
    route: req.path,
    method: req.method,
    error: err.message || String(err),
    userId: (req as any).user?.uid,
    statusCode,
  }).catch((logErr) => {
    console.error('[Monitor] Failed to persist error log:', logErr);
  });
  
  res.status(statusCode).json({
    error: isDev ? err.message : 'Internal server error',
    ...(isDev && { stack: err.stack })
  });
});

const isDev = process.env.NODE_ENV !== 'production';

// In development, connect to DB asynchronously (don't block server startup)
// In production, wait for DB connection before starting server
const startServer = async () => {
  if (!isDev) {
    await connectDB();
  } else {
    connectDB().catch(() => {
      console.warn('[PostAura] Continuing without DB in dev mode...');
    });
  }

  app.listen(PORT, () => {
    console.log(`[PostAura] Backend running on http://localhost:${PORT}`);
    console.log(`[SECURITY] ✅ Security headers applied`);
    console.log(`[SECURITY] ✅ Response sanitization active`);
    console.log(`[SECURITY] ✅ Rate limiting enabled (7 CORS origins)`);
    console.log(`[SECURITY] ✅ Admin endpoints protected with stricter rate limits`);
    
    // Start background tasks and pre-warm global trending topics
    startScheduler();
    void warmGlobalTrends();
    console.log(`[PostAura] Scheduler started for background tasks.`);
  });
};

startServer().catch((err) => {
  console.error('[PostAura] Failed to start server:', err);
  process.exit(1);
});
