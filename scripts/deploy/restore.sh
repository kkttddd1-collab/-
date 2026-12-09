#!/bin/sh
# Восстановление базы из копии: ./scripts/deploy/restore.sh backups/samobranka-....sql.gz
# ВНИМАНИЕ: текущие данные в базе будут заменены данными из копии.
set -e
cd "$(dirname "$0")/../.."
[ -f "$1" ] || { echo "Укажите файл копии: ./scripts/deploy/restore.sh backups/ФАЙЛ.sql.gz" >&2; exit 1; }
printf 'Заменить данные в базе данными из %s? Напишите ДА: ' "$1"
read -r ANSWER
[ "$ANSWER" = "ДА" ] || { echo "Отменено."; exit 1; }
docker compose stop app
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"'
gunzip -c "$1" | docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -q'
docker compose up -d app
echo "Готово: база восстановлена из $1"
