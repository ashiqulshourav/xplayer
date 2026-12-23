import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadMigrationConfig } from '../config/env.js';
import { createMigrationPool } from '../db/pool.js';
import { getMigrationStatus, migrateUp, rollbackLatest } from './runner.js';

const DEFAULT_MIGRATIONS_DIR = fileURLToPath(new URL('../../../migrations/', import.meta.url));

function printUsage(): void {
  console.log('Usage: node dist/src/migrations/cli.js <up|down [steps]|status>');
}

function resolveMigrationsDir(env: NodeJS.ProcessEnv): string {
  const configuredDir = env.MIGRATIONS_DIR?.trim();

  if (configuredDir) {
    return path.resolve(configuredDir);
  }

  return DEFAULT_MIGRATIONS_DIR;
}

export async function runCli(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<number> {
  const [command, argument] = argv;

  if (!command || command === '--help' || command === '-h') {
    printUsage();
    return 0;
  }

  if (command !== 'up' && command !== 'down' && command !== 'status') {
    console.error(`Unknown migration command: ${command}`);
    printUsage();
    return 1;
  }

  let steps = 1;

  if (command === 'down' && argument !== undefined) {
    steps = Number(argument);

    if (!Number.isInteger(steps) || steps < 1) {
      console.error('Rollback steps must be a positive integer');
      return 1;
    }
  }

  const config = loadMigrationConfig(env);
  const migrationsDir = resolveMigrationsDir(env);
  const pool = createMigrationPool(config);

  try {
    if (command === 'up') {
      const result = await migrateUp(pool, { migrationsDir });
      console.log(JSON.stringify({ command: 'up', ...result }, null, 2));
      return 0;
    }

    if (command === 'down') {
      const result = await rollbackLatest(pool, { migrationsDir, steps });
      console.log(JSON.stringify({ command: 'down', ...result }, null, 2));
      return 0;
    }

    const status = await getMigrationStatus(pool, { migrationsDir });
    console.log(JSON.stringify({ command: 'status', ...status }, null, 2));
    return 0;
  } finally {
    await pool.end();
  }
}

const entryPath = process.argv[1];

if (entryPath && pathToFileURL(path.resolve(entryPath)).href === import.meta.url) {
  runCli(process.argv.slice(2))
    .then((exitCode) => {
      process.exitCode = exitCode;
    })
    .catch((error: unknown) => {
      console.error(
        error instanceof Error ? `${error.name}: ${error.message}` : 'Migration command failed',
      );
      process.exitCode = 1;
    });
}
