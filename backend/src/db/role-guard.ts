import type { Pool, PoolClient } from 'pg';

export interface RuntimeRoleInfo {
  currentUser: string;
  isSuperuser: boolean;
  isMigrationRoleMember: boolean;
}

export async function getRuntimeRoleInfo(client: Pool | PoolClient): Promise<RuntimeRoleInfo> {
  const result = await client.query<{
    current_user_name: string;
    is_superuser: boolean;
    is_migration_role_member: boolean;
  }>(
    `SELECT current_user AS current_user_name,
            r.rolsuper AS is_superuser,
            CASE
              WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'xplayer_migrator')
              THEN pg_has_role(current_user, 'xplayer_migrator', 'MEMBER')
              ELSE false
            END AS is_migration_role_member
       FROM pg_roles r
      WHERE r.rolname = current_user`,
  );

  const row = result.rows[0];

  if (!row) {
    throw new Error('Unable to resolve the current PostgreSQL role');
  }

  return {
    currentUser: row.current_user_name,
    isSuperuser: row.is_superuser,
    isMigrationRoleMember: row.is_migration_role_member,
  };
}

export async function assertRuntimeDatabaseRole(client: Pool | PoolClient): Promise<RuntimeRoleInfo> {
  const info = await getRuntimeRoleInfo(client);

  if (info.isSuperuser) {
    throw new Error(`Runtime database role "${info.currentUser}" must not be a PostgreSQL superuser`);
  }

  if (info.currentUser === 'xplayer_migrator' || info.isMigrationRoleMember) {
    throw new Error(
      `Runtime database role "${info.currentUser}" must not own migrations or inherit the migration role`,
    );
  }

  return info;
}
