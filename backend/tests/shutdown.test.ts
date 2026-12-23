import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { silentLogger } from '../src/lib/logger.js';
import { createShutdownManager, type ShutdownManager } from '../src/lib/shutdown.js';

describe('graceful shutdown', () => {
  it('runs tasks once in order and reuses the same shutdown promise', async () => {
    const order: string[] = [];
    const manager: ShutdownManager = createShutdownManager({
      tasks: [
        async () => {
          await new Promise((resolve) => setTimeout(resolve, 5));
          order.push('server');
        },
        () => {
          order.push('pool');
        },
      ],
      logger: silentLogger,
    });

    const first = manager.shutdown('SIGTERM');
    const second = manager.shutdown('SIGINT');
    assert.equal(manager.isShuttingDown(), true);
    assert.equal(first, second);

    const result = await first;
    assert.equal(result.ok, true);
    assert.equal(result.timedOut, false);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(order, ['server', 'pool']);
  });

  it('continues remaining tasks after one fails', async () => {
    const order: string[] = [];
    const manager = createShutdownManager({
      tasks: [
        () => {
          order.push('failing');
          throw new Error('server close failed');
        },
        () => {
          order.push('pool');
        },
      ],
      logger: silentLogger,
    });

    const result = await manager.shutdown();

    assert.equal(result.ok, false);
    assert.equal(result.timedOut, false);
    assert.equal(result.errors.length, 1);
    assert.deepEqual(order, ['failing', 'pool']);
  });

  it('times out cleanly when a shutdown task hangs', async () => {
    const manager = createShutdownManager({
      tasks: [() => new Promise<void>(() => undefined)],
      timeoutMs: 20,
      logger: silentLogger,
    });

    const result = await manager.shutdown();

    assert.equal(result.ok, false);
    assert.equal(result.timedOut, true);
  });
});
