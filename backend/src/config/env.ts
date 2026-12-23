import { z } from 'zod';

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

export const nodeEnvSchema = z.enum(['development', 'test', 'staging', 'production']);
export const sslModeSchema = z.enum(['disable', 'require', 'verify-full']);

export type NodeEnv = z.infer<typeof nodeEnvSchema>;
export type DbSslMode = z.infer<typeof sslModeSchema>;

const postgresUrlSchema = z
  .string()
  .trim()
  .min(1, 'must be set')
  .superRefine((value, ctx) => {
    let parsed: URL;

    try {
      parsed = new URL(value);
    } catch {
      ctx.addIssue({
        code: 'custom',
        message: 'must be a valid PostgreSQL connection URL',
      });
      return;
    }

    if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
      ctx.addIssue({
        code: 'custom',
        message: 'must use postgres:// or postgresql://',
      });
    }

    if (!parsed.username) {
      ctx.addIssue({
        code: 'custom',
        message: 'must include a database username',
      });
    }

    if (!parsed.pathname || parsed.pathname === '/') {
      ctx.addIssue({
        code: 'custom',
        message: 'must include a database name',
      });
    }
  });

function envInteger(min: number, max: number, fallback: number) {
  return z.preprocess(
    (value) => (value === undefined || value === '' ? undefined : value),
    z.coerce.number().int().min(min).max(max).default(fallback),
  );
}

function usernameOf(connectionString: string): string {
  try {
    return decodeURIComponent(new URL(connectionString).username);
  } catch {
    return '';
  }
}

const runtimeEnvSchema = z
  .object({
    NODE_ENV: nodeEnvSchema.default('development'),
    PORT: envInteger(1, 65535, 3000),
    DATABASE_URL: postgresUrlSchema,
    DB_SSL_MODE: sslModeSchema.default('disable'),
    DB_POOL_MAX: envInteger(1, 50, 10),
    DB_IDLE_TIMEOUT_MS: envInteger(0, 300_000, 30_000),
    DB_CONNECTION_TIMEOUT_MS: envInteger(100, 60_000, 5_000),
    DB_APP_NAME: z.string().trim().min(1).max(64).default('xplayer-api'),
  })
  .superRefine((value, ctx) => {
    const username = usernameOf(value.DATABASE_URL);

    if (username === 'postgres') {
      ctx.addIssue({
        path: ['DATABASE_URL'],
        code: 'custom',
        message: 'must not use the postgres superuser for runtime access',
      });
    }

    if (username === 'xplayer_migrator') {
      ctx.addIssue({
        path: ['DATABASE_URL'],
        code: 'custom',
        message: 'must use a runtime role, not the migration role',
      });
    }
  });

const migrationEnvSchema = z
  .object({
    MIGRATION_DATABASE_URL: postgresUrlSchema,
    DB_SSL_MODE: sslModeSchema.default('disable'),
    DB_CONNECTION_TIMEOUT_MS: envInteger(100, 60_000, 5_000),
    DB_APP_NAME: z.string().trim().min(1).max(64).default('xplayer-migrator'),
  })
  .superRefine((value, ctx) => {
    const username = usernameOf(value.MIGRATION_DATABASE_URL);

    if (username === 'xplayer_app') {
      ctx.addIssue({
        path: ['MIGRATION_DATABASE_URL'],
        code: 'custom',
        message: 'must use the migration role, not the runtime role',
      });
    }
  });

export interface RuntimeConfig {
  nodeEnv: NodeEnv;
  port: number;
  databaseUrl: string;
  sslMode: DbSslMode;
  applicationName: string;
  pool: {
    max: number;
    idleTimeoutMillis: number;
    connectionTimeoutMillis: number;
  };
}

export interface MigrationConfig {
  databaseUrl: string;
  sslMode: DbSslMode;
  applicationName: string;
  connectionTimeoutMillis: number;
}

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.length > 0 ? issue.path.join('.') : '(root)'}: ${issue.message}`)
    .join('; ');
}

export function loadRuntimeConfig(env: NodeJS.ProcessEnv = process.env): RuntimeConfig {
  const result = runtimeEnvSchema.safeParse(env);

  if (!result.success) {
    throw new ConfigurationError(`Invalid runtime environment: ${formatIssues(result.error)}`);
  }

  const parsed = result.data;

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    databaseUrl: parsed.DATABASE_URL,
    sslMode: parsed.DB_SSL_MODE,
    applicationName: parsed.DB_APP_NAME,
    pool: {
      max: parsed.DB_POOL_MAX,
      idleTimeoutMillis: parsed.DB_IDLE_TIMEOUT_MS,
      connectionTimeoutMillis: parsed.DB_CONNECTION_TIMEOUT_MS,
    },
  };
}

export function loadMigrationConfig(env: NodeJS.ProcessEnv = process.env): MigrationConfig {
  const result = migrationEnvSchema.safeParse(env);

  if (!result.success) {
    throw new ConfigurationError(`Invalid migration environment: ${formatIssues(result.error)}`);
  }

  const parsed = result.data;

  return {
    databaseUrl: parsed.MIGRATION_DATABASE_URL,
    sslMode: parsed.DB_SSL_MODE,
    applicationName: parsed.DB_APP_NAME,
    connectionTimeoutMillis: parsed.DB_CONNECTION_TIMEOUT_MS,
  };
}

export function getDatabaseUsername(connectionString: string): string {
  return usernameOf(connectionString);
}

export function getDatabaseName(connectionString: string): string {
  try {
    return decodeURIComponent(new URL(connectionString).pathname.replace(/^\//, ''));
  } catch {
    return '';
  }
}

export function getDatabaseHost(connectionString: string): string {
  try {
    return new URL(connectionString).hostname;
  } catch {
    return '';
  }
}

export function redactDatabaseUrl(connectionString: string): string {
  try {
    const url = new URL(connectionString);
    if (url.password) {
      url.password = 'REDACTED';
    }
    return url.toString();
  } catch {
    return '[invalid PostgreSQL URL]';
  }
}
