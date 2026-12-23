import { consoleLogger, type Logger } from './logger.js';

export interface ShutdownResult {
  ok: boolean;
  timedOut: boolean;
  errors: Error[];
}

export interface ShutdownManagerOptions {
  tasks: Array<() => Promise<void> | void>;
  timeoutMs?: number;
  logger?: Logger;
}

export interface ShutdownManager {
  shutdown(reason?: string): Promise<ShutdownResult>;
  isShuttingDown(): boolean;
}

export function createShutdownManager(options: ShutdownManagerOptions): ShutdownManager {
  const logger = options.logger ?? consoleLogger;
  const timeoutMs = options.timeoutMs ?? 10_000;
  let activeShutdown: Promise<ShutdownResult> | undefined;

  async function runShutdown(reason: string): Promise<ShutdownResult> {
    logger.info('Graceful shutdown started', { reason });

    const errors: Error[] = [];
    let timer: NodeJS.Timeout | undefined;

    const timeoutPromise = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), timeoutMs);
    });

    const workPromise = (async (): Promise<'done'> => {
      for (const task of options.tasks) {
        try {
          await task();
        } catch (error) {
          const normalizedError = error instanceof Error ? error : new Error(String(error));
          errors.push(normalizedError);
          logger.error('Shutdown task failed', { message: normalizedError.message });
        }
      }

      return 'done';
    })();

    const outcome = await Promise.race([workPromise, timeoutPromise]);

    if (timer) {
      clearTimeout(timer);
    }

    const timedOut = outcome === 'timeout';

    if (timedOut) {
      logger.error('Graceful shutdown timed out', { timeoutMs });
    } else if (errors.length > 0) {
      logger.error('Graceful shutdown completed with errors', { errorCount: errors.length });
    } else {
      logger.info('Graceful shutdown complete', { reason });
    }

    return {
      ok: !timedOut && errors.length === 0,
      timedOut,
      errors,
    };
  }

  return {
    isShuttingDown: () => activeShutdown !== undefined,
    shutdown(reason = 'shutdown') {
      if (!activeShutdown) {
        activeShutdown = runShutdown(reason);
      }

      return activeShutdown;
    },
  };
}

export function installShutdownHandlers(
  manager: ShutdownManager,
  signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM'],
  onComplete?: (result: ShutdownResult, signal: NodeJS.Signals) => void,
): () => void {
  const handlers: Array<[NodeJS.Signals, () => void]> = signals.map((signal) => {
    const handler = (): void => {
      void manager.shutdown(signal).then((result) => {
        onComplete?.(result, signal);
      });
    };

    process.on(signal, handler);
    return [signal, handler];
  });

  return () => {
    for (const [signal, handler] of handlers) {
      process.off(signal, handler);
    }
  };
}
