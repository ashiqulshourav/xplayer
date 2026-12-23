import type { Server } from 'node:http';
import { createApp } from './app.js';
import { loadRuntimeConfig } from './config/env.js';
import { createRuntimePool } from './db/pool.js';
import { assertRuntimeDatabaseRole } from './db/role-guard.js';
import { consoleLogger } from './lib/logger.js';
import { createShutdownManager, installShutdownHandlers } from './lib/shutdown.js';

async function start(): Promise<void> {
  const config = loadRuntimeConfig();
  const logger = consoleLogger;
  const pool = createRuntimePool(config, logger);
  let server: Server | undefined;

  try {
    const client = await pool.connect();

    try {
      await assertRuntimeDatabaseRole(client);
    } finally {
      client.release();
    }

    const app = createApp({ pool, logger });

    server = await new Promise<Server>((resolve, reject) => {
      const listeningServer = app.listen(config.port);

      listeningServer.once('listening', () => resolve(listeningServer));
      listeningServer.once('error', (error) => reject(error));
    });

    logger.info('XPLAYER backend started', {
      port: config.port,
      nodeEnv: config.nodeEnv,
    });
  } catch (error) {
    await pool.end().catch(() => undefined);
    throw error;
  }

  const runningServer = server;
  const shutdownManager = createShutdownManager({
    tasks: [
      () =>
        new Promise<void>((resolve, reject) => {
          runningServer.close((error) => {
            if (error) {
              reject(error);
            } else {
              resolve();
            }
          });
        }),
      () => pool.end(),
    ],
    logger,
  });

  installShutdownHandlers(shutdownManager, ['SIGINT', 'SIGTERM'], (result) => {
    logger.info('Process shutdown finished', {
      ok: result.ok,
      timedOut: result.timedOut,
    });
    process.exitCode = result.ok ? 0 : 1;
  });
}

start().catch((error: unknown) => {
  consoleLogger.error('Failed to start XPLAYER backend', {
    message: error instanceof Error ? error.message : String(error),
  });
  process.exitCode = 1;
});
