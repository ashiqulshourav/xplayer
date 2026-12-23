import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { Pool } from 'pg';
import {
  getDatabaseHost,
  getDatabaseName,
  getDatabaseUsername,
  loadMigrationConfig,
  loadRuntimeConfig,
  type MigrationConfig,
  type RuntimeConfig,
} from '../src/config/env.js';
import { checkDatabaseHealth } from '../src/db/health.js';
import { createMigrationPool, createRuntimePool } from '../src/db/pool.js';
import { assertRuntimeDatabaseRole } from '../src/db/role-guard.js';
import { withTransaction } from '../src/db/transaction.js';
import { silentLogger } from '../src/lib/logger.js';
import { createShutdownManager } from '../src/lib/shutdown.js';
import {
  MigrationChecksumError,
  MigrationExecutionError,
  MigrationOrderError,
} from '../src/migrations/errors.js';
import {
  getMigrationStatus,
  migrateUp,
  rollbackAll,
  rollbackLatest,
} from '../src/migrations/runner.js';

interface IntegrationConfig {
  migrationConfig: MigrationConfig;
  runtimeConfig: RuntimeConfig;
}

function loadIntegrationConfig(env: NodeJS.ProcessEnv): IntegrationConfig {
  const migrationUrl = env.TEST_MIGRATION_DATABASE_URL?.trim();
  const runtimeUrl = env.TEST_DATABASE_URL?.trim();

  if (!migrationUrl || !runtimeUrl) {
    throw new Error(
      'TEST_MIGRATION_DATABASE_URL and TEST_DATABASE_URL must both be configured for integration tests',
    );
  }

  const sslMode = env.TEST_DB_SSL_MODE?.trim() || env.DB_SSL_MODE?.trim() || 'disable';

  if (getDatabaseUsername(migrationUrl) !== 'xplayer_migrator') {
    throw new Error('TEST_MIGRATION_DATABASE_URL must use the xplayer_migrator role');
  }

  if (getDatabaseUsername(runtimeUrl) !== 'xplayer_app') {
    throw new Error('TEST_DATABASE_URL must use the xplayer_app role');
  }

  if (getDatabaseName(migrationUrl) !== 'xplayer_test') {
    throw new Error('TEST_MIGRATION_DATABASE_URL must target the isolated xplayer_test database');
  }

  if (getDatabaseName(runtimeUrl) !== 'xplayer_test') {
    throw new Error('TEST_DATABASE_URL must target the isolated xplayer_test database');
  }

  const localHosts = new Set(['localhost', '127.0.0.1']);
  const migrationHost = getDatabaseHost(migrationUrl);
  const runtimeHost = getDatabaseHost(runtimeUrl);

  if (!localHosts.has(migrationHost) || !localHosts.has(runtimeHost)) {
    throw new Error('Integration test database URLs must target localhost/127.0.0.1');
  }

  return {
    migrationConfig: loadMigrationConfig({
      MIGRATION_DATABASE_URL: migrationUrl,
      DB_SSL_MODE: sslMode,
      DB_APP_NAME: 'xplayer-integration-migrator',
    }),
    runtimeConfig: loadRuntimeConfig({
      DATABASE_URL: runtimeUrl,
      DB_SSL_MODE: sslMode,
      DB_APP_NAME: 'xplayer-integration-runtime',
    }),
  };
}

const integrationConfigured = Boolean(
  process.env.TEST_MIGRATION_DATABASE_URL?.trim() && process.env.TEST_DATABASE_URL?.trim(),
);

function isPermissionDenied(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === '42501'
  );
}

async function tableExists(pool: Pool, qualifiedName: string): Promise<boolean> {
  const result = await pool.query<{ table_name: string | null }>(
    'SELECT to_regclass($1)::text AS table_name',
    [qualifiedName],
  );
  return result.rows[0]?.table_name !== null && result.rows[0]?.table_name !== undefined;
}

async function writeMigrationPair(
  migrationsDir: string,
  base: string,
  upSql: string,
  downSql: string,
): Promise<void> {
  await writeFile(path.join(migrationsDir, `${base}.sql`), upSql);
  await writeFile(path.join(migrationsDir, `${base}.down.sql`), downSql);
}

test(
  'PostgreSQL integration: migrations, transactions and restricted runtime permissions',
  {
    skip: integrationConfigured
      ? false
      : 'Set TEST_MIGRATION_DATABASE_URL (xplayer_migrator) and TEST_DATABASE_URL (xplayer_app) against an isolated test database',
    timeout: 60_000,
  },
  async (t) => {
    const config = loadIntegrationConfig(process.env);
    const logger = silentLogger;
    const suffix = `${process.pid}_${Date.now()}`;
    const tableName = `app.db01_test_${suffix}`;
    const extraTableName = `app.db01_extra_${suffix}`;
    const failingTableName = `app.db01_fail_${suffix}`;
    const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'xplayer-db-it-'));
    const migrationsDir = path.join(tempRoot, 'migrations');
    const migrationPool = createMigrationPool(config.migrationConfig, logger);
    const runtimePool = createRuntimePool(config.runtimeConfig, logger);
    let secondMigrationPool: Pool | undefined;

    const migration0001Sql = `
CREATE TABLE ${tableName} (
  id integer PRIMARY KEY,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE ${tableName} FROM PUBLIC, xplayer_app;
GRANT SELECT, INSERT ON TABLE ${tableName} TO xplayer_app;
`;

    const migration0002Sql = `
CREATE TABLE ${extraTableName} (
  id integer PRIMARY KEY
);

REVOKE ALL ON TABLE ${extraTableName} FROM PUBLIC, xplayer_app;
GRANT SELECT, INSERT ON TABLE ${extraTableName} TO xplayer_app;
`;

    const failingMigrationSql = `
CREATE TABLE ${failingTableName} (
  id integer PRIMARY KEY
);

SELECT 1 / 0;
`;

    try {
      await mkdir(migrationsDir, { recursive: true });
      await writeMigrationPair(
        migrationsDir,
        '0001_db01_test',
        migration0001Sql,
        `DROP TABLE ${tableName};`,
      );

      await t.test('applies migrations and records history in infra.schema_migrations', async () => {
        const result = await migrateUp(migrationPool, { migrationsDir, logger });

        assert.equal(result.applied.length, 1);
        assert.equal(result.alreadyApplied, 0);
        assert.equal(result.applied[0]?.version, '0001');
        assert.equal(result.applied[0]?.checksum.length, 64);
        assert.equal(await tableExists(migrationPool, tableName), true);

        const history = await migrationPool.query<{
          version: string;
          name: string;
          checksum: string;
          applied_by: string;
        }>(
          `SELECT version, name, checksum, applied_by
             FROM infra.schema_migrations
            ORDER BY version`,
        );
        const currentUser = await migrationPool.query<{ current_user_name: string }>(
          'SELECT current_user AS current_user_name',
        );

        assert.equal(history.rows.length, 1);
        assert.equal(history.rows[0]?.version, '0001');
        assert.equal(history.rows[0]?.name, 'db01_test');
        assert.equal(history.rows[0]?.applied_by, currentUser.rows[0]?.current_user_name);
      });

      await t.test('is idempotent when migrations are rerun', async () => {
        const result = await migrateUp(migrationPool, { migrationsDir, logger });

        assert.equal(result.applied.length, 0);
        assert.equal(result.alreadyApplied, 1);

        const history = await migrationPool.query<{ count: string }>(
          'SELECT count(*)::text AS count FROM infra.schema_migrations',
        );
        assert.equal(history.rows[0]?.count, '1');

        const status = await getMigrationStatus(migrationPool, { migrationsDir });
        assert.equal(status.tableExists, true);
        assert.equal(status.applied.length, 1);
        assert.equal(status.pending.length, 0);
        assert.equal(status.checksumMismatches.length, 0);
      });

      await t.test('rejects out-of-order pending migrations', async () => {
        await writeMigrationPair(
          migrationsDir,
          '0000_db01_older',
          'SELECT 1;',
          'SELECT 1;',
        );

        try {
          await assert.rejects(
            migrateUp(migrationPool, { migrationsDir, logger }),
            MigrationOrderError,
          );
        } finally {
          await rm(path.join(migrationsDir, '0000_db01_older.sql'), { force: true });
          await rm(path.join(migrationsDir, '0000_db01_older.down.sql'), { force: true });
        }

        const history = await migrationPool.query<{ count: string }>(
          'SELECT count(*)::text AS count FROM infra.schema_migrations',
        );
        assert.equal(history.rows[0]?.count, '1');
      });

      await t.test('rolls back a failed migration transaction completely', async () => {
        await writeMigrationPair(
          migrationsDir,
          '0003_db01_failing',
          failingMigrationSql,
          `DROP TABLE IF EXISTS ${failingTableName};`,
        );

        await assert.rejects(
          migrateUp(migrationPool, { migrationsDir, logger }),
          MigrationExecutionError,
        );

        assert.equal(await tableExists(migrationPool, failingTableName), false);
        const history = await migrationPool.query<{ count: string }>(
          `SELECT count(*)::text AS count
             FROM infra.schema_migrations
            WHERE version = '0003'`,
        );
        assert.equal(history.rows[0]?.count, '0');

        await rm(path.join(migrationsDir, '0003_db01_failing.sql'), { force: true });
        await rm(path.join(migrationsDir, '0003_db01_failing.down.sql'), { force: true });
      });

      await t.test('detects checksum drift on applied migrations', async () => {
        await writeFile(
          path.join(migrationsDir, '0001_db01_test.sql'),
          `${migration0001Sql}\n-- edited after apply\n`,
        );

        try {
          await assert.rejects(
            migrateUp(migrationPool, { migrationsDir, logger }),
            MigrationChecksumError,
          );
        } finally {
          await writeFile(path.join(migrationsDir, '0001_db01_test.sql'), migration0001Sql);
        }
      });

      await t.test('serializes concurrent migration runs with an advisory lock', async () => {
        await writeMigrationPair(
          migrationsDir,
          '0002_db01_extra',
          migration0002Sql,
          `DROP TABLE ${extraTableName};`,
        );

        secondMigrationPool = createMigrationPool(config.migrationConfig, logger);

        const [first, second] = await Promise.all([
          migrateUp(migrationPool, { migrationsDir, logger }),
          migrateUp(secondMigrationPool, { migrationsDir, logger }),
        ]);
        const appliedCounts = [first.applied.length, second.applied.length].sort(
          (left, right) => left - right,
        );

        assert.deepEqual(appliedCounts, [0, 1]);
        assert.equal(await tableExists(migrationPool, extraTableName), true);

        const history = await migrationPool.query<{ count: string }>(
          'SELECT count(*)::text AS count FROM infra.schema_migrations',
        );
        assert.equal(history.rows[0]?.count, '2');
      });

      await t.test('rolls back the latest migration and can re-apply it', async () => {
        const rollback = await rollbackLatest(migrationPool, {
          migrationsDir,
          steps: 1,
          logger,
        });

        assert.equal(rollback.rolledBack.length, 1);
        assert.equal(rollback.rolledBack[0]?.version, '0002');
        assert.equal(rollback.remainingApplied, 1);
        assert.equal(await tableExists(migrationPool, extraTableName), false);

        const reapply = await migrateUp(migrationPool, { migrationsDir, logger });
        assert.equal(reapply.applied.length, 1);
        assert.equal(reapply.applied[0]?.version, '0002');
        assert.equal(await tableExists(migrationPool, extraTableName), true);
      });

      await t.test('commits and rolls back application transactions', async () => {
        await assert.rejects(
          withTransaction(migrationPool, async (client) => {
            await client.query(`INSERT INTO ${tableName} (id, note) VALUES ($1, $2)`, [
              9001,
              'rolled back',
            ]);
            throw new Error('force rollback');
          }),
          /force rollback/,
        );

        const rolledBack = await migrationPool.query<{ count: string }>(
          `SELECT count(*)::text AS count FROM ${tableName} WHERE id = 9001`,
        );
        assert.equal(rolledBack.rows[0]?.count, '0');

        await withTransaction(migrationPool, async (client) => {
          await client.query(`INSERT INTO ${tableName} (id, note) VALUES ($1, $2)`, [
            9002,
            'committed',
          ]);
        });

        const committed = await migrationPool.query<{ count: string }>(
          `SELECT count(*)::text AS count FROM ${tableName} WHERE id = 9002`,
        );
        assert.equal(committed.rows[0]?.count, '1');

        await migrationPool.query(`DELETE FROM ${tableName} WHERE id = 9002`);
      });

      await t.test('restricts runtime permissions and keeps append-only tables append-only', async () => {
        const roleInfo = await assertRuntimeDatabaseRole(runtimePool);
        assert.equal(roleInfo.currentUser, 'xplayer_app');
        assert.equal(roleInfo.isSuperuser, false);
        assert.equal(roleInfo.isMigrationRoleMember, false);

        const migrationRole = await migrationPool.query<{ current_user_name: string }>(
          'SELECT current_user AS current_user_name',
        );
        assert.equal(migrationRole.rows[0]?.current_user_name, 'xplayer_migrator');
        assert.notEqual(roleInfo.currentUser, migrationRole.rows[0]?.current_user_name);

        const migrationPrivileges = await migrationPool.query<{
          can_select_history: boolean;
          can_insert_history: boolean;
          can_update_history: boolean;
          can_delete_history: boolean;
          can_truncate_history: boolean;
          can_create_in_app: boolean;
        }>(
          `SELECT has_table_privilege('xplayer_app', 'infra.schema_migrations', 'SELECT') AS can_select_history,
                  has_table_privilege('xplayer_app', 'infra.schema_migrations', 'INSERT') AS can_insert_history,
                  has_table_privilege('xplayer_app', 'infra.schema_migrations', 'UPDATE') AS can_update_history,
                  has_table_privilege('xplayer_app', 'infra.schema_migrations', 'DELETE') AS can_delete_history,
                  has_table_privilege('xplayer_app', 'infra.schema_migrations', 'TRUNCATE') AS can_truncate_history,
                  has_schema_privilege('xplayer_app', 'app', 'CREATE') AS can_create_in_app`,
        );

        assert.deepEqual(migrationPrivileges.rows[0], {
          can_select_history: false,
          can_insert_history: false,
          can_update_history: false,
          can_delete_history: false,
          can_truncate_history: false,
          can_create_in_app: false,
        });

        const readable = await runtimePool.query<{ count: string }>(
          `SELECT count(*)::text AS count FROM ${tableName}`,
        );
        assert.equal(readable.rows[0]?.count, '0');

        await runtimePool.query(`INSERT INTO ${tableName} (id, note) VALUES ($1, $2)`, [
          1,
          'append only',
        ]);

        const inserted = await runtimePool.query<{ note: string }>(
          `SELECT note FROM ${tableName} WHERE id = 1`,
        );
        assert.equal(inserted.rows[0]?.note, 'append only');

        await assert.rejects(
          runtimePool.query(`UPDATE ${tableName} SET note = $1 WHERE id = 1`, ['changed']),
          isPermissionDenied,
        );
        await assert.rejects(
          runtimePool.query(`DELETE FROM ${tableName} WHERE id = 1`),
          isPermissionDenied,
        );
        await assert.rejects(runtimePool.query(`TRUNCATE TABLE ${tableName}`), isPermissionDenied);
        await assert.rejects(
          runtimePool.query(`CREATE TABLE app.db01_runtime_denied_${suffix} (id integer)`),
          isPermissionDenied,
        );
        await assert.rejects(
          runtimePool.query('SELECT * FROM infra.schema_migrations'),
          isPermissionDenied,
        );
      });

      await t.test('reports database health and shuts down cleanly', async () => {
        const health = await checkDatabaseHealth(runtimePool, { logger });
        assert.equal(health.status, 'ok');
        assert.ok(health.latencyMs >= 0);

        const shutdownPool = createRuntimePool(config.runtimeConfig, logger);
        const shutdownManager = createShutdownManager({
          tasks: [() => shutdownPool.end()],
          logger,
        });

        try {
          const result = await shutdownManager.shutdown('integration-test');
          assert.equal(result.ok, true);
          assert.equal(result.timedOut, false);
          assert.equal(shutdownManager.isShuttingDown(), true);
          await assert.rejects(shutdownPool.query('SELECT 1'), /after calling end/);
        } finally {
          await shutdownPool.end().catch(() => undefined);
        }
      });

      await t.test('rolls back all migrations cleanly', async () => {
        const result = await rollbackAll(migrationPool, { migrationsDir, logger });

        assert.deepEqual(
          result.rolledBack.map((migration) => migration.version),
          ['0002', '0001'],
        );
        assert.equal(result.remainingApplied, 0);
        assert.equal(await tableExists(migrationPool, extraTableName), false);
        assert.equal(await tableExists(migrationPool, tableName), false);

        const history = await migrationPool.query<{ count: string }>(
          'SELECT count(*)::text AS count FROM infra.schema_migrations',
        );
        assert.equal(history.rows[0]?.count, '0');
      });
    } finally {
      try {
        await writeFile(path.join(migrationsDir, '0001_db01_test.sql'), migration0001Sql);
      } catch {
        // Directory may not exist if setup failed.
      }

      if (secondMigrationPool) {
        await secondMigrationPool.end().catch(() => undefined);
      }

      try {
        await rollbackAll(migrationPool, { migrationsDir, logger });
      } catch {
        // Best-effort cleanup; the test database should be isolated.
      }

      await Promise.allSettled([migrationPool.end(), runtimePool.end()]);
      await rm(tempRoot, { recursive: true, force: true });
    }
  },
);
