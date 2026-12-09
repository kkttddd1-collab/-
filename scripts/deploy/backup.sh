#!/bin/sh
# Ежедневная копия базы: backups/samobranka-ГГГГ-ММ-ДД.sql.gz, хранится 14 последних.
# Запуск вручную: ./scripts/deploy/backup.sh   Для расписания — см. README («Копии базы»).
set -e
cd "$(dirname "$0")/../.."
mkdir -p backups
FILE="backups/samobranka-$(date +%Y-%m-%d_%H%M).sql.gz"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-acl' | gzip > "$FILE"
# пустой или крошечный файл — значит, копия не получилась
if [ "$(wc -c < "$FILE")" -lt 2000 ]; then echo "ОШИБКА: копия пустая, удаляю $FILE" >&2; rm -f "$FILE"; exit 1; fi
echo "Готово: $FILE ($(du -h "$FILE" | cut -f1))"
# оставляем 14 последних
ls -1t backups/samobranka-*.sql.gz 2>/dev/null | tail -n +15 | xargs -r rm -f
