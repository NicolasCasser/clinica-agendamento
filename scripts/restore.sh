#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ $# -lt 1 ]]; then
  echo "Uso: $0 <arquivo.dump> [banco_destino]" >&2
  echo "Exemplo: $0 backups/clinicadb_20261201T020000Z.dump clinicadb_restore" >&2
  exit 1
fi

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

: "${POSTGRES_DB:?defina POSTGRES_DB no .env}"
: "${POSTGRES_USER:?defina POSTGRES_USER no .env}"

dump_file="$1"
target_db="${2:-${RESTORE_DB:-${POSTGRES_DB}_restore}}"

if [[ ! -f "$dump_file" ]]; then
  echo "Arquivo de backup não encontrado: $dump_file" >&2
  exit 1
fi

if [[ "$target_db" == "$POSTGRES_DB" && "${FORCE_RESTORE_CURRENT:-0}" != "1" ]]; then
  echo "Recusando restaurar sobre o banco principal sem FORCE_RESTORE_CURRENT=1." >&2
  echo "Pare o backend e faça um backup antes de qualquer restauração destrutiva." >&2
  exit 1
fi

echo "Restaurando $dump_file em $target_db..."

docker compose exec -T postgres dropdb \
  -U "$POSTGRES_USER" \
  --if-exists \
  "$target_db"

docker compose exec -T postgres createdb \
  -U "$POSTGRES_USER" \
  "$target_db"

docker compose exec -T postgres pg_restore \
  -U "$POSTGRES_USER" \
  -d "$target_db" \
  --no-owner \
  --no-privileges < "$dump_file"

docker compose exec -T postgres psql \
  -U "$POSTGRES_USER" \
  -d "$target_db" \
  -c "SELECT COUNT(*) AS usuarios FROM users;"

echo "Restauração concluída em $target_db. Valide os dados antes de substituir o banco principal."
