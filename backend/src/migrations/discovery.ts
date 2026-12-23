import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { MigrationDiscoveryError } from './errors.js';

const UP_PATTERN = /^(\d{4})_([a-z][a-z0-9_]*)\.sql$/;
const DOWN_PATTERN = /^(\d{4})_([a-z][a-z0-9_]*)\.down\.sql$/;

export interface MigrationFile {
  version: string;
  numericVersion: number;
  name: string;
  upPath: string;
  downPath: string | null;
  upSql: string;
  downSql: string | null;
  checksum: string;
}

export function normalizeSql(sql: string): string {
  return sql.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

export function computeMigrationChecksum(sql: string): string {
  return createHash('sha256').update(normalizeSql(sql), 'utf8').digest('hex');
}

interface UpCandidate {
  version: string;
  name: string;
  base: string;
  fileName: string;
  filePath: string;
}

interface DownCandidate {
  version: string;
  name: string;
  base: string;
  fileName: string;
  filePath: string;
}

export async function discoverMigrations(migrationsDir: string): Promise<MigrationFile[]> {
  const resolvedDir = path.resolve(migrationsDir);
  let entries;

  try {
    entries = await readdir(resolvedDir, { withFileTypes: true });
  } catch (error) {
    throw new MigrationDiscoveryError(`Unable to read migrations directory: ${resolvedDir}`, {
      cause: error,
    });
  }

  const upByVersion = new Map<string, UpCandidate>();
  const upByBase = new Map<string, UpCandidate>();
  const downByBase = new Map<string, DownCandidate>();
  const invalidFiles: string[] = [];

  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }

    const fileName = entry.name;
    const filePath = path.join(resolvedDir, fileName);
    const upMatch = UP_PATTERN.exec(fileName);

    if (upMatch) {
      const version = upMatch[1] as string;
      const name = upMatch[2] as string;
      const base = `${version}_${name}`;
      const existing = upByVersion.get(version);

      if (existing) {
        throw new MigrationDiscoveryError(
          `Duplicate migration version ${version}: ${existing.fileName} and ${fileName}`,
        );
      }

      const candidate: UpCandidate = { version, name, base, fileName, filePath };
      upByVersion.set(version, candidate);
      upByBase.set(base, candidate);
      continue;
    }

    const downMatch = DOWN_PATTERN.exec(fileName);

    if (downMatch) {
      const version = downMatch[1] as string;
      const name = downMatch[2] as string;
      const base = `${version}_${name}`;
      const candidate: DownCandidate = { version, name, base, fileName, filePath };
      downByBase.set(base, candidate);
      continue;
    }

    if (fileName.toLowerCase().endsWith('.sql')) {
      invalidFiles.push(fileName);
    }
  }

  if (invalidFiles.length > 0) {
    throw new MigrationDiscoveryError(
      `Invalid migration filename(s): ${invalidFiles.sort().join(', ')}. Expected NNNN_snake_case.sql or NNNN_snake_case.down.sql`,
    );
  }

  for (const down of downByBase.values()) {
    if (!upByBase.has(down.base)) {
      throw new MigrationDiscoveryError(
        `Down migration ${down.fileName} has no matching up migration`,
      );
    }
  }

  const orderedUp = [...upByVersion.values()].sort(
    (left, right) => Number(left.version) - Number(right.version),
  );
  const migrations: MigrationFile[] = [];

  for (const up of orderedUp) {
    const upSql = normalizeSql(await readFile(up.filePath, 'utf8'));

    if (upSql.trim().length === 0) {
      throw new MigrationDiscoveryError(`Migration file is empty: ${up.fileName}`);
    }

    const down = downByBase.get(up.base);
    let downSql: string | null = null;
    let downPath: string | null = null;

    if (down) {
      downSql = normalizeSql(await readFile(down.filePath, 'utf8'));
      downPath = down.filePath;
    }

    migrations.push({
      version: up.version,
      numericVersion: Number(up.version),
      name: up.name,
      upPath: up.filePath,
      downPath,
      upSql,
      downSql,
      checksum: computeMigrationChecksum(upSql),
    });
  }

  return migrations;
}
