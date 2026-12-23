import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ConfigurationError,
  getDatabaseHost,
  getDatabaseName,
  getDatabaseUsername,
  loadMigrationConfig,
  loadRuntimeConfig,
  redactDatabaseUrl,
} from '../src/config/env.js';

const runtimeUrl = 'postgresql://xplayer_app:local-secret@localhost:5432/xplayer_dev';
const migrationUrl = 'postgresql://xplayer_migrator:local-secret@localhost:5432/xplayer_dev';

describe('environment configuration', () => {
  it('loads runtime configuration with safe defaults', () => {
    const config = loadRuntimeConfig({ DATABASE_URL: runtimeUrl });

    assert.equal(config.nodeEnv, 'development');
    assert.equal(config.port, 3000);
    assert.equal(config.databaseUrl, runtimeUrl);
    assert.equal(config.sslMode, 'disable');
    assert.equal(config.applicationName, 'xplayer-api');
    assert.deepEqual(config.pool, {
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  });

  it('parses explicit runtime configuration values', () => {
    const config = loadRuntimeConfig({
      NODE_ENV: 'test',
      PORT: '4100',
      DATABASE_URL: runtimeUrl,
      DB_SSL_MODE: 'verify-full',
      DB_POOL_MAX: '4',
      DB_IDLE_TIMEOUT_MS: '1000',
      DB_CONNECTION_TIMEOUT_MS: '2500',
      DB_APP_NAME: 'xplayer-test',
    });

    assert.equal(config.nodeEnv, 'test');
    assert.equal(config.port, 4100);
    assert.equal(config.sslMode, 'verify-full');
    assert.equal(config.applicationName, 'xplayer-test');
    assert.deepEqual(config.pool, {
      max: 4,
      idleTimeoutMillis: 1000,
      connectionTimeoutMillis: 2500,
    });
  });

  it('rejects missing or malformed runtime database URLs', () => {
    assert.throws(() => loadRuntimeConfig({}), ConfigurationError);
    assert.throws(
      () => loadRuntimeConfig({ DATABASE_URL: 'mysql://xplayer_app:pw@localhost/xplayer_dev' }),
      /postgres:\/\/ or postgresql:\/\//,
    );
    assert.throws(
      () => loadRuntimeConfig({ DATABASE_URL: 'postgresql://localhost:5432/xplayer_dev' }),
      /must include a database username/,
    );
    assert.throws(
      () => loadRuntimeConfig({ DATABASE_URL: 'postgresql://xplayer_app@localhost:5432' }),
      /must include a database name/,
    );
  });

  it('prevents privileged or migration roles from runtime configuration', () => {
    assert.throws(
      () =>
        loadRuntimeConfig({
          DATABASE_URL: 'postgresql://postgres:pw@localhost:5432/xplayer_dev',
        }),
      /must not use the postgres superuser/,
    );
    assert.throws(
      () =>
        loadRuntimeConfig({
          DATABASE_URL: 'postgresql://xplayer_migrator:pw@localhost:5432/xplayer_dev',
        }),
      /must use a runtime role/,
    );
  });

  it('validates numeric settings without exposing connection secrets', () => {
    let caught: unknown;

    try {
      loadRuntimeConfig({
        DATABASE_URL: runtimeUrl,
        PORT: 'not-a-port',
      });
    } catch (error) {
      caught = error;
    }

    assert.ok(caught instanceof ConfigurationError);
    assert.match(caught.message, /PORT/);
    assert.doesNotMatch(caught.message, /local-secret/);
  });

  it('loads the migration configuration independently from runtime configuration', () => {
    const config = loadMigrationConfig({
      MIGRATION_DATABASE_URL: migrationUrl,
      DB_APP_NAME: 'xplayer-migrator-test',
    });

    assert.equal(config.databaseUrl, migrationUrl);
    assert.equal(config.applicationName, 'xplayer-migrator-test');
    assert.equal(config.connectionTimeoutMillis, 5_000);
    assert.throws(() => loadMigrationConfig({ DATABASE_URL: runtimeUrl }), ConfigurationError);
  });

  it('rejects runtime credentials in migration configuration', () => {
    assert.throws(
      () => loadMigrationConfig({ MIGRATION_DATABASE_URL: runtimeUrl }),
      /must use the migration role/,
    );
  });

  it('extracts usernames and redacts passwords from database URLs', () => {
    assert.equal(getDatabaseUsername(runtimeUrl), 'xplayer_app');
    assert.equal(getDatabaseUsername('not-a-url'), '');
    assert.equal(getDatabaseName(runtimeUrl), 'xplayer_dev');
    assert.equal(getDatabaseName('not-a-url'), '');
    assert.equal(getDatabaseHost(runtimeUrl), 'localhost');
    assert.equal(getDatabaseHost('not-a-url'), '');

    const redacted = redactDatabaseUrl(runtimeUrl);
    assert.match(redacted, /^postgresql:\/\/xplayer_app:REDACTED@localhost:5432\/xplayer_dev$/);
    assert.doesNotMatch(redacted, /local-secret/);
    assert.equal(redactDatabaseUrl('not-a-url'), '[invalid PostgreSQL URL]');
  });
});
