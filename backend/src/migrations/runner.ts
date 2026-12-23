import { performance } from 'node:perf_hooks';
import path from 'node:path';
import type { Pool, PoolClient } from 'pg';
import { consoleLogger, type Logger } from '../lib/logger.js';
import { discoverMigrations, type MigrationFile } from './discovery.js';
import {
  MigrationChecksumError,
  MigrationExecutionError,
  MigrationOrderError,
  MigrationRollbackError,
} from './errors.js';

const MIGRATION_LOCK_NAMESPACE = 20_261_224;
const MIGRATION_LOCK_KEY = 1;

const BOOTSTRAP_MIGRATIONS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS infra.schema_migrations (
  version text PRIMARY KEY,
  name text NOT NULL,
  checksum text NOT NULL CHECK (checksum ~ '^[0-9a-f]{64}$'),
  applied_at timestamptz NOT NULL DEFAULT now(),
  applied_by text NOT NULL DEFAULT current_user,
  execution_ms integer NOT NULL CHECK (execution_ms >= 0)
);

COMMENT ON TABLE infra.schema_migrations IS 'Versioned SQL migration history. Owned by the migration role and inaccessible to the runtime role.';

REVOKE ALL ON TABLE infra.schema_migrations FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'xplayer_app') THEN
    REVOKE ALL ON TABLE infra.schema_migrations FROM xplayer_app;
  END IF;
END
$$;
`;

interface AppliedMigrationRow {
  version: string;
  name: string;
  checksum: string;
  applied_at: Date | string;
  applied_by: string;
  execution_ms: number;
}

export interface AppliedMigrationSummary {
  version: string;
  name: string;
  checksum: string;
  executionMs: number;
}

export interface MigrateUpResult {
  applied: AppliedMigrationSummary[];
  alreadyApplied: number;
}

export interface RolledBackMigrationSummary {
  version: string;
  name: string;
  executionMs: number;
}

export interface RollbackResult {
  rolledBack: RolledBackMigrationSummary[];
  remainingApplied: number;
}

export interface MigrateUpOptions {
  migrationsDir: string;
  logger?: Logger;
}

export interface RollbackOptions {
  migrationsDir: string;
  steps?: number;
  logger?: Logger;
}

export interface MigrationStatus {
  migrationsDir: string;
  tableExists: boolean;
  applied: Array<{
    version: string;
    name: string;
    checksum: string;
    appliedAt: string;
    appliedBy: string;
    executionMs: number;
    checksumMatches: boolean | null;
  }>;
  pending: Array<{
    version: string;
    name: string;
    checksum: string;
    hasDownMigration: boolean;
  }>;
  missing: Array<{ version: string; name: string }>;
  checksumMismatches: Array<{
    version: string;
    name: string;
    expectedChecksum: string;
    appliedChecksum: string;
  }>;
}

async function withMigrationLock<T>(
  pool: Pool,
  logger: Logger,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  let lockAcquired = false;
  let releaseError: Error | undefined;

  try {
    await client.query('SELECT pg_advisory_lock($1, $2)', [
      MIGRATION_LOCK_NAMESPACE,
      MIGRATION_LOCK_KEY,
    ]);
    lockAcquired = true;
    logger.info('Migration advisory lock acquired', { key: MIGRATION_LOCK_KEY });

    return await work(client);
  } finally {
    if (lockAcquired) {
      try {
        await client.query('SELECT pg_advisory_unlock($1, $2)', [
          MIGRATION_LOCK_NAMESPACE,
          MIGRATION_LOCK_KEY,
        ]);
      } catch (unlockError) {
        releaseError =
          unlockError instanceof Error ? unlockError : new Error(String(unlockError));
        logger.error('Failed to release migration advisory lock', { message: releaseError.message });
      }
    }

    if (releaseError) {
      client.release(releaseError);
    } else {
      client.release();
    }
  }
}

async function ensureMigrationsTable(client: PoolClient): Promise<void> {
  await client.query(BOOTSTRAP_MIGRATIONS_TABLE_SQL);
}

async function loadAppliedMigrations(client: PoolClient): Promise<AppliedMigrationRow[]> {
  const result = await client.query<AppliedMigrationRow>(
    `SELECT version, name, checksum, applied_at, applied_by, execution_ms
       FROM infra.schema_migrations
      ORDER BY version ASC`,
  );

  return result.rows;
}

function mapFilesByVersion(migrations: MigrationFile[]): Map<string, MigrationFile> {
  return new Map(migrations.map((migration) => [migration.version, migration]));
}

function validateAppliedMigrations(
  applied: AppliedMigrationRow[],
  filesByVersion: Map<string, MigrationFile>,
): void {
  for (const row of applied) {
    const file = filesByVersion.get(row.version);

    if (!file) {
      throw new MigrationOrderError(
        `Applied migration ${row.version}_${row.name} is missing from the migrations directory`,
      );
    }

    if (file.name !== row.name) {
      throw new MigrationChecksumError(
        `Applied migration ${row.version} has name "${row.name}" in the database but "${file.name}" locally`,
      );
    }

    if (file.checksum !== row.checksum) {
      throw new MigrationChecksumError(
        `Checksum mismatch for applied migration ${row.version}_${row.name}; do not edit applied migrations`,
      );
    }
  }
}

function getPendingMigrations(
  applied: AppliedMigrationRow[],
  migrations: MigrationFile[],
): MigrationFile[] {
  const appliedVersions = new Set(applied.map((row) => row.version));
  const pending = migrations.filter((migration) => !appliedVersions.has(migration.version));
  const highestApplied = applied.reduce((highest, row) => {
    return Math.max(highest, Number.parseInt(row.version, 10));
  }, 0);

  for (const migration of pending) {
    if (migration.numericVersion < highestApplied) {
      throw new MigrationOrderError(
        `Pending migration ${migration.version}_${migration.name} is older than an already-applied migration`,
      );
    }
  }

  return pending;
}

async function applyMigration(
  client: PoolClient,
  migration: MigrationFile,
  logger: Logger,
): Promise<AppliedMigrationSummary> {
  const startedAt = performance.now();

  await client.query('BEGIN');

  try {
    await client.query(migration.upSql);
    const executionMs = Math.max(0, Math.round(performance.now() - startedAt));

    await client.query(
      `INSERT INTO infra.schema_migrations (version, name, checksum, execution_ms)
       VALUES ($1, $2, $3, $4)`,
      [migration.version, migration.name, migration.checksum, executionMs],
    );
    await client.query('COMMIT');

    logger.info('Migration applied', {
      version: migration.version,
      name: migration.name,
      executionMs,
    });

    return {
      version: migration.version,
      name: migration.name,
      checksum: migration.checksum,
      executionMs,
    };
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      logger.error('Migration rollback after failure also failed', {
        version: migration.version,
        name: migration.name,
        message: rollbackError instanceof Error ? rollbackError.message : String(rollbackError),
      });
    }

    throw new MigrationExecutionError(
      `Failed to apply migration ${migration.version}_${migration.name}; transaction rolled back`,
      { cause: error },
    );
  }
}

export async function migrateUp(pool: Pool, options: MigrateUpOptions): Promise<MigrateUpResult> {
  const logger = options.logger ?? consoleLogger;
  const migrations = await discoverMigrations(options.migrationsDir);
  const filesByVersion = mapFilesByVersion(migrations);

  return withMigrationLock(pool, logger, async (client) => {
    await ensureMigrationsTable(client);

    const applied = await loadAppliedMigrations(client);
    validateAppliedMigrations(applied, filesByVersion);

    const pending = getPendingMigrations(applied, migrations);
    const appliedNow: AppliedMigrationSummary[] = [];

    for (const migration of pending) {
      appliedNow.push(await applyMigration(client, migration, logger));
    }

    return {
      applied: appliedNow,
      alreadyApplied: applied.length,
    };
  });
}

async function rollbackInternal(
  pool: Pool,
  options: Omit<RollbackOptions, 'steps'>,
  mode: { steps: number } | { all: true },
): Promise<RollbackResult> {
  const logger = options.logger ?? consoleLogger;
  const migrations = await discoverMigrations(options.migrationsDir);
  const filesByVersion = mapFilesByVersion(migrations);

  return withMigrationLock(pool, logger, async (client) => {
    await ensureMigrationsTable(client);

    const applied = await loadAppliedMigrations(client);
    validateAppliedMigrations(applied, filesByVersion);

    const requestedCount = 'all' in mode ? applied.length : Math.min(mode.steps, applied.length);
    const targets = applied.slice(applied.length - requestedCount).reverse();
    const rollbackPlan = targets.map((row) => {
      const file = filesByVersion.get(row.version);

      if (!file) {
        throw new MigrationRollbackError(
          `Applied migration ${row.version}_${row.name} is missing from the migrations directory`,
        );
      }

      if (!file.downSql) {
        throw new MigrationRollbackError(
          `Rollback migration is missing for ${row.version}_${row.name}`,
        );
      }

      return { row, file, downSql: file.downSql };
    });

    const rolledBack: RolledBackMigrationSummary[] = [];

    for (const entry of rollbackPlan) {
      const startedAt = performance.now();

      await client.query('BEGIN');

      try {
        await client.query(entry.downSql);
        await client.query('DELETE FROM infra.schema_migrations WHERE version = $1', [
          entry.row.version,
        ]);
        await client.query('COMMIT');
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          logger.error('Rollback transaction cleanup failed', {
            version: entry.row.version,
            name: entry.row.name,
            message: rollbackError instanceof Error ? rollbackError.message : String(rollbackError),
          });
        }

        throw new MigrationRollbackError(
          `Failed to roll back migration ${entry.row.version}_${entry.row.name}; transaction rolled back`,
          { cause: error },
        );
      }

      const executionMs = Math.max(0, Math.round(performance.now() - startedAt));
      logger.info('Migration rolled back', {
        version: entry.row.version,
        name: entry.row.name,
        executionMs,
      });
      rolledBack.push({
        version: entry.row.version,
        name: entry.row.name,
        executionMs,
      });
    }

    return {
      rolledBack,
      remainingApplied: applied.length - rolledBack.length,
    };
  });
}

export async function rollbackLatest(pool: Pool, options: RollbackOptions): Promise<RollbackResult> {
  const steps = options.steps ?? 1;

  if (!Number.isInteger(steps) || steps < 1) {
    throw new MigrationRollbackError('Rollback steps must be a positive integer');
  }

  return rollbackInternal(pool, options, { steps });
}

export async function rollbackAll(
  pool: Pool,
  options: Omit<RollbackOptions, 'steps'>,
): Promise<RollbackResult> {
  return rollbackInternal(pool, options, { all: true });
}

export async function getMigrationStatus(
  pool: Pool,
  options: { migrationsDir: string },
): Promise<MigrationStatus> {
  const migrations = await discoverMigrations(options.migrationsDir);
  const filesByVersion = mapFilesByVersion(migrations);
  const client = await pool.connect();

  try {
    const tableResult = await client.query<{ table_name: string | null }>(
      `SELECT to_regclass('infra.schema_migrations')::text AS table_name`,
    );
    const tableExists = tableResult.rows[0]?.table_name !== null && tableResult.rows[0] !== undefined;
    const appliedRows = tableExists ? await loadAppliedMigrations(client) : [];
    const appliedVersions = new Set(appliedRows.map((row) => row.version));

    const applied = appliedRows.map((row) => {
      const file = filesByVersion.get(row.version);
      const appliedAt =
        row.applied_at instanceof Date
          ? row.applied_at.toISOString()
          : new Date(row.applied_at).toISOString();

      return {
        version: row.version,
        name: row.name,
        checksum: row.checksum,
        appliedAt,
        appliedBy: row.applied_by,
        executionMs: row.execution_ms,
        checksumMatches: file ? file.checksum === row.checksum : null,
      };
    });

    const pending = migrations
      .filter((migration) => !appliedVersions.has(migration.version))
      .map((migration) => ({
        version: migration.version,
        name: migration.name,
        checksum: migration.checksum,
        hasDownMigration: migration.downSql !== null,
      }));

    const missing = appliedRows
      .filter((row) => !filesByVersion.has(row.version))
      .map((row) => ({ version: row.version, name: row.name }));

    const checksumMismatches = appliedRows.flatMap((row) => {
      const file = filesByVersion.get(row.version);

      if (!file || file.checksum === row.checksum) {
        return [];
      }

      return [
        {
          version: row.version,
          name: row.name,
          expectedChecksum: file.checksum,
          appliedChecksum: row.checksum,
        },
      ];
    });

    return {
      migrationsDir: path.resolve(options.migrationsDir),
      tableExists,
      applied,
      pending,
      missing,
      checksumMismatches,
    };
  } finally {
    client.release();
  }
}
