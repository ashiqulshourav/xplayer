-- Read-only privilege review for local development/staging verification.
-- Run with the migration role (or a read-only administrative role):
--   psql "$MIGRATION_DATABASE_URL" -f backend/sql/inspect_privileges.sql
-- Contains no credentials and makes no changes.

\echo '== Roles =='
SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolcanlogin
FROM pg_roles
WHERE rolname IN ('xplayer_migrator', 'xplayer_app')
ORDER BY rolname;

\echo '== Schema privileges for runtime role =='
SELECT n.nspname AS schema_name,
       has_schema_privilege('xplayer_app', n.oid, 'USAGE') AS runtime_usage,
       has_schema_privilege('xplayer_app', n.oid, 'CREATE') AS runtime_create
FROM pg_namespace n
WHERE n.nspname IN ('app', 'infra')
ORDER BY n.nspname;

\echo '== Default privileges =='
SELECT pg_get_userbyid(d.defaclrole) AS owner_role,
       COALESCE(n.nspname, '(global)') AS schema_name,
       d.defaclobjtype AS object_type,
       d.defaclacl AS default_acl
FROM pg_default_acl d
LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
WHERE pg_get_userbyid(d.defaclrole) IN ('xplayer_migrator', 'xplayer_app')
   OR d.defaclacl::text LIKE '%xplayer_app%'
ORDER BY owner_role, schema_name, object_type;

\echo '== Runtime/public table privileges (non-system schemas) =='
SELECT grantee, table_schema, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE grantee IN ('xplayer_app', 'PUBLIC')
  AND table_schema NOT IN ('pg_catalog', 'information_schema')
ORDER BY table_schema, table_name, grantee, privilege_type;

\echo '== Role memberships =='
SELECT r.rolname AS role_name, m.rolname AS member_name
FROM pg_auth_members am
JOIN pg_roles r ON r.oid = am.roleid
JOIN pg_roles m ON m.oid = am.member
WHERE r.rolname IN ('xplayer_migrator', 'xplayer_app')
   OR m.rolname IN ('xplayer_migrator', 'xplayer_app')
ORDER BY r.rolname, m.rolname;
