#!/usr/bin/env bash
# Aplica as migrações num Postgres limpo e roda os testes de segurança.
# Uso local: ./scripts/db-test.sh   (sobe um Postgres temporário no Docker)
# No CI:     DATABASE_URL=postgres://... ./scripts/db-test.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CONTAINER=""
if [ -z "${DATABASE_URL:-}" ]; then
  CONTAINER=lojafacil-dbtest
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
  docker run -d --rm --name "$CONTAINER" -e POSTGRES_PASSWORD=postgres -p 54329:5432 postgres:16-alpine >/dev/null
  trap 'docker rm -f "$CONTAINER" >/dev/null 2>&1 || true' EXIT
  DATABASE_URL=postgres://postgres:postgres@localhost:54329/postgres
  for _ in $(seq 1 30); do psql "$DATABASE_URL" -c 'select 1' >/dev/null 2>&1 && break; sleep 1; done
fi
run() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$1"; }
run supabase/tests/00_supabase_shim.sql
for f in supabase/migrations/*.sql; do echo "migração: $f"; run "$f"; done
for f in supabase/tests/*.test.sql; do echo "teste: $f"; psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -qtA -f "$f" 2>&1 | grep -vE "^\s*$|^\{|^[0-9a-f-]{36}$" | sed "s/^psql:[^ ]* NOTICE:  //"; test "${PIPESTATUS[0]}" -eq 0; done
