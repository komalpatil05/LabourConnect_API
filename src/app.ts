import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { createAuthClient } from './config/supabase.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { apiRouter } from './routes/index.js';

function isOriginAllowed(origin: string | undefined, allowedPatterns: string[]): boolean {
  if (!origin) return true;
  for (const pattern of allowedPatterns) {
    if (pattern === '*' || pattern === origin) return true;
    if (pattern.includes('*')) {
      const escaped: string = pattern
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*');
      if (new RegExp(`^${escaped}$`).test(origin)) {
        return true;
      }
    }
  }
  return false;
}

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin, env.corsOrigins)) {
          callback(null, true);
        } else {
          callback(new Error(`CORS blocked for origin: ${origin}`));
        }
      },
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  const healthHandler: express.RequestHandler = async (_req, res) => {
    let databaseStatus: 'connected' | 'disconnected' = 'disconnected';

    try {
      const { error } = await createAuthClient()
        .from('profiles')
        .select('id')
        .limit(0);

      if (!error || error.code === '42501') {
        databaseStatus = 'connected';
      } else {
        console.error('Supabase connectivity check failed:', error.code);
      }
    } catch (error) {
      console.error(
        'Supabase connectivity check failed:',
        error instanceof Error ? error.name : 'Unknown error'
      );
    }

    const healthy = databaseStatus === 'connected';
    res.status(healthy ? 200 : 503).json({
      success: healthy,
      data: {
        service: 'labour-connect-api',
        status: healthy ? 'ok' : 'degraded',
        server: 'running',
        api: 'running',
        database: databaseStatus,
      },
    });
  };

  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        service: 'labour-connect-api',
        status: 'running',
        health: '/health',
        apiBase: '/api',
      },
    });
  });

  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
