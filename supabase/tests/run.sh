#!/usr/bin/env bash
# Sobe um Postgres temporário, aplica as migrations e roda os testes SQL.
# Uso: supabase/tests/run.sh   (precisa de Postgres 14+ instalado)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}"
DIR="$(mktemp -d)"; PORT="${PGPORT:-54329}"
if [ "$(id -u)" = 0 ]; then
  chown -R postgres "$DIR"; RUN=(su postgres -c)
else RUN=(bash -c); fi
trap '"${RUN[@]}" "$PGBIN/pg_ctl -D $DIR/data -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"${RUN[@]}" "$PGBIN/initdb -D $DIR/data -A trust -U postgres >/dev/null"
"${RUN[@]}" "$PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR' -l $DIR/log -w start >/dev/null"
export PGHOST="$DIR" PGPORT="$PORT" PGUSER=postgres
psql -qX -v ON_ERROR_STOP=1 -c "create database st" postgres
export PGDATABASE=st
psql -qX -v ON_ERROR_STOP=1 -f "$ROOT/supabase/tests/00_supabase_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do echo "→ $(basename "$f")"; psql -qX -v ON_ERROR_STOP=1 -f "$f"; done
for f in "$ROOT"/supabase/tests/[1-9]*.sql; do echo "→ $(basename "$f")"; psql -qX -v ON_ERROR_STOP=1 -o /dev/null -f "$f"; done
echo "✔ migrations e testes de banco passaram"
