import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Pool } from 'pg';
import { checkDatabaseHealth } from '../src/db/health.js';
import { silentLogger } from '../src/lib/logger.js';

function createPool(query: () => Promise<{ rows: Array<{ ok: number }> }>): Pool {
  return { query } as unknown as Pool;
}

describe('database health checks', () => {
  it('reports ok with latency and timestamp', async () => {
    const result = await checkDatabaseHealth(
      createPool(async () => ({ rows: [{ ok: 1 }] })),
      { logger: silentLogger },
    );

    assert.equal(result.status, 'ok');
    assert.equal(typeof result.latencyMs, 'number');
    assert.ok(result.latencyMs >= 0);
    assert.ok(!Number.isNaN(Date.parse(result.checkedAt)));
  });

  it('reports error without throwing when the query fails', async () => {
    const result = await checkDatabaseHealth(
      createPool(async () => {
        throw new Error('connection refused');
      }),
      { logger: silentLogger },
    );

    assert.equal(result.status, 'error');
    assert.ok(result.latencyMs >= 0);
  });

  it('reports error when the check exceeds its timeout', async () => {
    const hangingQuery = new Promise<{ rows: Array<{ ok: number }> }>(() => undefined);
    const result = await checkDatabaseHealth(
      createPool(() => hangingQuery),
      { timeoutMs: 20, logger: silentLogger },
    );

    assert.equal(result.status, 'error');
  });
});
