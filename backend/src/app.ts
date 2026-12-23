import express, { type Express } from 'express';
import type { Pool } from 'pg';
import { checkDatabaseHealth } from './db/health.js';
import { consoleLogger, type Logger } from './lib/logger.js';

export interface AppDependencies {
  pool: Pool;
  logger?: Logger;
}

export function createApp(dependencies: AppDependencies): Express {
  const app = express();
  const logger = dependencies.logger ?? consoleLogger;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_request, response) => {
    response.status(200).json({
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  app.get('/health/ready', async (_request, response) => {
    const database = await checkDatabaseHealth(dependencies.pool, { logger });
    const ready = database.status === 'ok';

    response.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'not_ready',
      database,
    });
  });

  app.use((_request, response) => {
    response.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  return app;
}
