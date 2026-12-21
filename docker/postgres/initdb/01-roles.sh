#!/bin/sh
# Runs once, on an empty data directory, as the superuser POSTGRES_USER.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v database="$POSTGRES_DB" \
  -v migrator_password="$APP_MIGRATOR_PASSWORD" \
  -v runtime_password="$APP_RUNTIME_PASSWORD" \
  -v readonly_password="$APP_READONLY_PASSWORD" <<'SQL'
create role app_migrator login password :'migrator_password';
create role app_runtime login password :'runtime_password';
-- Reads only, for exports and analysis: in production, it connects to a replica.
create role app_readonly login password :'readonly_password';

-- The database owner owns the `public` schema and can create trusted extensions (pg_trgm, btree_gist).
alter database :"database" owner to app_migrator;
-- Whatever the server's `timezone`: `timestamptz` values are read and written in UTC, and `date_trunc` cuts days in UTC.
alter database :"database" set timezone to 'UTC';

alter role app_runtime set statement_timeout = '5s';
alter role app_runtime set idle_in_transaction_session_timeout = '10s';
alter role app_runtime set transaction_timeout = '30s';

alter role app_readonly set statement_timeout = '30s';
alter role app_readonly set idle_in_transaction_session_timeout = '10s';
alter role app_readonly set work_mem = '16MB';

-- No default privileges on tables: each table declares those of each role, granted by its migration (`privileges.ts`).
alter default privileges for role app_migrator in schema public
  grant usage, select on sequences to app_runtime;

-- `PUBLIC` may execute a function from its creation. Only a default for every schema can take that back.
alter default privileges for role app_migrator revoke execute on functions from public;
SQL
