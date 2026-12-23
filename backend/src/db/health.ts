import { performance } from 'node:perf_hooks';
import type { Pool, PoolClient } from 'pg';
import { consoleLogger, type Logger } from '../lib/logger.js';

export interface DatabaseHealthResult {
  status: 'ok' | 'error';
  latencyMs: number;
  checkedAt: string;
}

export interface DatabaseHealthOptions {
  timeoutMs?: number;
  logger?: Logger;
}

export async function checkDatabaseHealth(
  pool: Pool | PoolClient,
  options: DatabaseHealthOptions = {},
): Promise<DatabaseHealthResult> {
  const timeoutMs = options.timeoutMs ?? 2_000;
  const logger = options.logger ?? consoleLogger;
  const startedAt = performance.now();
  const checkedAt = new Date().toISOString();
  let timer: NodeJS.Timeout | undefined;

  try {
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error('Database health check timed out'));
      }, timeoutMs);
    });

    const result = await Promise.race([pool.query<{ ok: number }>('SELECT 1 AS ok'), timeoutPromise]);
    const row = result.rows[0];

    if (!row || Number(row.ok) !== 1) {
      throw new Error('Unexpected database health check result');
    }

    return {
      status: 'ok',
      latencyMs: Math.round(performance.now() - startedAt),
      checkedAt,
    };
  } catch (error) {
    logger.warn('Database health check failed', {
      message: error instanceof Error ? error.message : 'Unknown database error',
    });

    return {
      status: 'error',
      latencyMs: Math.round(performance.now() - startedAt),
      checkedAt,
    };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
