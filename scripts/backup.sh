#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

: "${POSTGRES_DB:?defina POSTGRES_DB no .env}"
: "${POSTGRES_USER:?defina POSTGRES_USER no .env}"

BACKUP_DIR="${BACKUP_DIR:-$ROOT_DIR/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
MAX_ATTEMPTS="${BACKUP_MAX_ATTEMPTS:-3}"
LOG_FILE="${BACKUP_LOG_FILE:-$BACKUP_DIR/backup.log}"

mkdir -p "$BACKUP_DIR"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_file="$BACKUP_DIR/${POSTGRES_DB}_${timestamp}.dump"
attempt=1

while true; do
  if docker compose exec -T postgres pg_dump \
    -U "$POSTGRES_USER" \
    -d "$POSTGRES_DB" \
    --format=custom \
    --no-owner \
    --no-privileges > "$backup_file" && [[ -s "$backup_file" ]]; then
    echo "$(date -Is) backup concluído: $backup_file" | tee -a "$LOG_FILE"
    break
  fi

  rm -f "$backup_file"

  if (( attempt >= MAX_ATTEMPTS )); then
    echo "$(date -Is) backup falhou após $attempt tentativas" | tee -a "$LOG_FILE" >&2
    exit 1
  fi

  echo "$(date -Is) tentativa $attempt falhou; repetindo" | tee -a "$LOG_FILE" >&2
  attempt=$((attempt + 1))
  sleep 5
done

find "$BACKUP_DIR" -maxdepth 1 -type f \
  -name "${POSTGRES_DB}_*.dump" \
  -mtime +"$RETENTION_DAYS" \
  -print -delete >> "$LOG_FILE"

echo "$(date -Is) retenção aplicada: ${RETENTION_DAYS} dias" | tee -a "$LOG_FILE"
