import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';
import type { Pool } from 'pg';
import { createApp } from '../src/app.js';
import { silentLogger } from '../src/lib/logger.js';

function poolReturning(rows: Array<{ ok: number }>): Pool {
  return { query: async () => ({ rows }) } as unknown as Pool;
}

async function withServer(
  pool: Pool,
  callback: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = createApp({ pool, logger: silentLogger });
  const server = app.listen(0, '127.0.0.1');

  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  const address = server.address() as AddressInfo;

  try {
    await callback(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }
}

describe('health endpoints', () => {
  it('serves liveness and readiness responses', async () => {
    await withServer(poolReturning([{ ok: 1 }]), async (baseUrl) => {
      const liveness = await fetch(`${baseUrl}/health`);
      assert.equal(liveness.status, 200);
      assert.equal(((await liveness.json()) as { status: string }).status, 'ok');

      const readiness = await fetch(`${baseUrl}/health/ready`);
      assert.equal(readiness.status, 200);
      const readinessBody = (await readiness.json()) as {
        status: string;
        database: { status: string };
      };
      assert.equal(readinessBody.status, 'ready');
      assert.equal(readinessBody.database.status, 'ok');
    });
  });

  it('returns 503 readiness when the database check fails', async () => {
    const failingPool = {
      query: async () => {
        throw new Error('database unavailable');
      },
    } as unknown as Pool;

    await withServer(failingPool, async (baseUrl) => {
      const readiness = await fetch(`${baseUrl}/health/ready`);
      assert.equal(readiness.status, 503);
      const body = (await readiness.json()) as { status: string };
      assert.equal(body.status, 'not_ready');
    });
  });

  it('returns a JSON 404 envelope for unknown routes', async () => {
    await withServer(poolReturning([{ ok: 1 }]), async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/unknown`);
      assert.equal(response.status, 404);
      const body = (await response.json()) as { error: { code: string } };
      assert.equal(body.error.code, 'NOT_FOUND');
    });
  });
});
