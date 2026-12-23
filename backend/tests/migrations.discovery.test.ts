import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  computeMigrationChecksum,
  discoverMigrations,
  normalizeSql,
} from '../src/migrations/discovery.js';
import { MigrationDiscoveryError } from '../src/migrations/errors.js';

async function createTempMigrationsDir(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'xplayer-migrations-test-'));
  return path.join(root, 'migrations');
}

async function withMigrationsDir(
  callback: (migrationsDir: string) => Promise<void>,
): Promise<void> {
  const migrationsDir = await createTempMigrationsDir();
  const root = path.dirname(migrationsDir);
  await mkdir(migrationsDir, { recursive: true });

  try {
    await callback(migrationsDir);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

describe('migration discovery', () => {
  it('discovers, sorts, loads and normalizes paired migrations', async () => {
    await withMigrationsDir(async (migrationsDir) => {
      const crlfSql = '\uFEFFCREATE TABLE app.example (id integer);\r\nCOMMENT ON TABLE app.example IS \'ok\';\r\n';
      const downSql = 'DROP TABLE app.example;';

      await writeFile(path.join(migrationsDir, '0002_second.sql'), 'SELECT 2;\n');
      await writeFile(path.join(migrationsDir, '0002_second.down.sql'), 'SELECT 22;\n');
      await writeFile(path.join(migrationsDir, '0001_first.sql'), crlfSql);
      await writeFile(path.join(migrationsDir, '0001_first.down.sql'), downSql);
      await writeFile(path.join(migrationsDir, 'README.md'), 'ignored');

      const migrations = await discoverMigrations(migrationsDir);

      assert.equal(migrations.length, 2);
      assert.deepEqual(
        migrations.map((migration) => `${migration.version}_${migration.name}`),
        ['0001_first', '0002_second'],
      );
      assert.equal(migrations[0]?.downSql, downSql);
      assert.equal(migrations[0]?.upSql, normalizeSql(crlfSql));
      assert.equal(migrations[0]?.checksum, computeMigrationChecksum(crlfSql));
      assert.equal(
        migrations[0]?.checksum,
        computeMigrationChecksum('CREATE TABLE app.example (id integer);\nCOMMENT ON TABLE app.example IS \'ok\';\n'),
      );
      assert.equal(migrations[1]?.downPath !== null, true);
    });
  });

  it('allows migrations without a down file', async () => {
    await withMigrationsDir(async (migrationsDir) => {
      await writeFile(path.join(migrationsDir, '0001_forward_only.sql'), 'SELECT 1;\n');

      const migrations = await discoverMigrations(migrationsDir);

      assert.equal(migrations[0]?.downPath, null);
      assert.equal(migrations[0]?.downSql, null);
    });
  });

  it('returns an empty list for an empty directory', async () => {
    await withMigrationsDir(async (migrationsDir) => {
      assert.deepEqual(await discoverMigrations(migrationsDir), []);
    });
  });

  it('rejects invalid and duplicate migration files', async () => {
    await withMigrationsDir(async (migrationsDir) => {
      await writeFile(path.join(migrationsDir, '0001_bad-name.sql'), 'SELECT 1;\n');
      await assert.rejects(discoverMigrations(migrationsDir), MigrationDiscoveryError);
    });

    await withMigrationsDir(async (migrationsDir) => {
      await writeFile(path.join(migrationsDir, '0001_first.sql'), 'SELECT 1;\n');
      await writeFile(path.join(migrationsDir, '0001_duplicate.sql'), 'SELECT 2;\n');
      await assert.rejects(discoverMigrations(migrationsDir), /Duplicate migration version 0001/);
    });

    await withMigrationsDir(async (migrationsDir) => {
      await writeFile(path.join(migrationsDir, '0001_first.down.sql'), 'SELECT 1;\n');
      await assert.rejects(discoverMigrations(migrationsDir), /has no matching up migration/);
    });

    await withMigrationsDir(async (migrationsDir) => {
      await writeFile(path.join(migrationsDir, '0001_empty.sql'), '   \n\t');
      await assert.rejects(discoverMigrations(migrationsDir), /Migration file is empty/);
    });

    await withMigrationsDir(async (migrationsDir) => {
      await assert.rejects(
        discoverMigrations(path.join(migrationsDir, 'missing')),
        /Unable to read migrations directory/,
      );
    });
  });
});
