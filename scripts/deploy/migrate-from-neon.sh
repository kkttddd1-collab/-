#!/bin/sh
# Перенос данных из Neon (старая база на Vercel) в новую базу на этом сервере.
# Порядок: docker compose up -d db   →   этот скрипт   →   docker compose up -d --build
# ВНИМАНИЕ: работает, только если сервер видит Neon. С российских серверов соединение часто зависает; тогда используйте выгрузку из админки (см. README, шаг «Перенос данных»).
# Нужна ссылка на базу Neon БЕЗ «пулера» (в Neon: Connect → отключите «Connection pooling»; в ссылке нет слова «-pooler»).
#   NEON_URL='postgresql://...' ./scripts/deploy/migrate-from-neon.sh
set -e
cd "$(dirname "$0")/../.."
[ -n "$NEON_URL" ] || { echo "Задайте NEON_URL='ссылка на базу Neon' (см. комментарий в начале файла)" >&2; exit 1; }
case "$NEON_URL" in *-pooler*) echo "Это ссылка с пулером (-pooler). Возьмите прямую ссылку без пулера." >&2; exit 1;; esac
count() { docker compose exec -T db sh -c "psql -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -At -c 'SELECT count(*) FROM \"User\"' 2>/dev/null" || echo "—"; }
echo "Пользователей в новой базе до переноса: $(count)"
echo "Скачиваю данные из Neon…"
docker run --rm --network host -e NEON_URL postgres:18-alpine sh -c 'pg_dump "$NEON_URL" --no-owner --no-acl --clean --if-exists' > /tmp/neon-dump.sql
[ "$(wc -c < /tmp/neon-dump.sql)" -gt 5000 ] || { echo "ОШИБКА: выгрузка пустая, проверьте ссылку." >&2; exit 1; }
echo "Загружаю в новую базу…"
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -q' < /tmp/neon-dump.sql
rm -f /tmp/neon-dump.sql
echo "Пользователей в новой базе после переноса: $(count)"
echo "Готово. Сравните число пользователей с Neon и запускайте сайт: docker compose up -d --build"
