import { Pool, type PoolConfig } from 'pg';
import type { DbSslMode, MigrationConfig, RuntimeConfig } from '../config/env.js';
import { consoleLogger, type Logger } from '../lib/logger.js';

export interface PoolSettings {
  connectionString: string;
  sslMode: DbSslMode;
  max: number;
  idleTimeoutMillis: number;
  connectionTimeoutMillis: number;
  applicationName: string;
  allowExitOnIdle?: boolean;
  onBackgroundError?: (error: Error) => void;
}

function sslForMode(mode: DbSslMode): PoolConfig['ssl'] {
  if (mode === 'disable') {
    return false;
  }

  if (mode === 'require') {
    return { rejectUnauthorized: false };
  }

  return { rejectUnauthorized: true };
}

export function createDatabasePool(settings: PoolSettings): Pool {
  const poolConfig: PoolConfig = {
    connectionString: settings.connectionString,
    ssl: sslForMode(settings.sslMode),
    max: settings.max,
    idleTimeoutMillis: settings.idleTimeoutMillis,
    connectionTimeoutMillis: settings.connectionTimeoutMillis,
    application_name: settings.applicationName,
    allowExitOnIdle: settings.allowExitOnIdle ?? false,
  };

  const pool = new Pool(poolConfig);

  pool.on('error', (error) => {
    if (settings.onBackgroundError) {
      settings.onBackgroundError(error);
    } else {
      consoleLogger.error('Unexpected idle PostgreSQL client error', { message: error.message });
    }
  });

  return pool;
}

export function createRuntimePool(config: RuntimeConfig, logger: Logger = consoleLogger): Pool {
  return createDatabasePool({
    connectionString: config.databaseUrl,
    sslMode: config.sslMode,
    max: config.pool.max,
    idleTimeoutMillis: config.pool.idleTimeoutMillis,
    connectionTimeoutMillis: config.pool.connectionTimeoutMillis,
    applicationName: config.applicationName,
    onBackgroundError: (error) => {
      logger.error('Unexpected idle PostgreSQL client error', { message: error.message });
    },
  });
}

export function createMigrationPool(config: MigrationConfig, logger: Logger = consoleLogger): Pool {
  return createDatabasePool({
    connectionString: config.databaseUrl,
    sslMode: config.sslMode,
    max: 1,
    idleTimeoutMillis: 1_000,
    connectionTimeoutMillis: config.connectionTimeoutMillis,
    applicationName: config.applicationName,
    allowExitOnIdle: true,
    onBackgroundError: (error) => {
      logger.error('Unexpected idle PostgreSQL client error', { message: error.message });
    },
  });
}
