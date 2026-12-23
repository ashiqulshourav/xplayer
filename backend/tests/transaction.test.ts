import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Pool } from 'pg';
import { withTransaction } from '../src/db/transaction.js';

function createFakePool(options: { failRollback?: boolean } = {}) {
  const statements: string[] = [];
  const releaseArguments: unknown[] = [];
  const client = {
    query: async (sql: string) => {
      statements.push(sql.trim());

      if (options.failRollback && sql.trim() === 'ROLLBACK') {
        throw new Error('rollback failed');
      }

      return { rows: [] };
    },
    release: (error?: unknown) => {
      releaseArguments.push(error);
    },
  };
  const pool = {
    connect: async () => client,
  } as unknown as Pool;

  return { pool, statements, releaseArguments };
}

describe('transaction management', () => {
  it('commits successful transactions and releases the client normally', async () => {
    const { pool, statements, releaseArguments } = createFakePool();

    const result = await withTransaction(pool, async () => 'committed');

    assert.equal(result, 'committed');
    assert.deepEqual(statements, ['BEGIN', 'COMMIT']);
    assert.deepEqual(releaseArguments, [undefined]);
  });

  it('rolls back failed transactions and preserves the original error', async () => {
    const { pool, statements, releaseArguments } = createFakePool();
    const failure = new Error('business failure');

    await assert.rejects(
      withTransaction(pool, async () => {
        throw failure;
      }),
      (error: unknown) => error === failure,
    );

    assert.deepEqual(statements, ['BEGIN', 'ROLLBACK']);
    assert.deepEqual(releaseArguments, [undefined]);
  });

  it('applies isolation and read-only transaction settings', async () => {
    const { pool, statements } = createFakePool();
    const queries: string[] = [];

    await withTransaction(
      pool,
      async (client) => {
        await client.query('SELECT 1');
        queries.push('callback');
      },
      { isolationLevel: 'serializable', readOnly: true },
    );

    assert.deepEqual(statements, [
      'BEGIN',
      'SET TRANSACTION ISOLATION LEVEL SERIALIZABLE',
      'SET TRANSACTION READ ONLY',
      'SELECT 1',
      'COMMIT',
    ]);
    assert.deepEqual(queries, ['callback']);
  });

  it('destroys the client when rollback also fails', async () => {
    const { pool, releaseArguments } = createFakePool({ failRollback: true });

    await assert.rejects(
      withTransaction(pool, async () => {
        throw new Error('original failure');
      }),
      /original failure/,
    );

    assert.equal(releaseArguments.length, 1);
    assert.ok(releaseArguments[0] instanceof Error);
    assert.match((releaseArguments[0] as Error).message, /rollback failed/);
  });
});
