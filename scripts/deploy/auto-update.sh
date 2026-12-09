#!/bin/sh
# Автообновление: раз в ночь проверяет GitHub и, если есть новый код, пересобирает сайт.
# Если сборка упала, старая версия сайта продолжает работать (docker compose не заменяет
# контейнер, пока новый образ не собран). Вручную: sh scripts/deploy/auto-update.sh
set -u
cd "$(dirname "$0")/../.."
LOG() { echo "$(date '+%F %T') $*"; }

# не запускаем второй экземпляр, если предыдущий ещё идёт
exec 9>/tmp/samobranka-update.lock
flock -n 9 || { LOG "уже идёт обновление, пропускаю"; exit 0; }

git fetch -q origin main || { LOG "ОШИБКА: не удалось связаться с GitHub"; exit 1; }
OLD=$(git rev-parse HEAD)
NEW=$(git rev-parse origin/main)
# Сравниваем не с кодом на диске (его мог подтянуть git pull вручную), а с тем, что реально собрано и запущено (файл .deployed).
DEPLOYED=$(cat .deployed 2>/dev/null || echo "")
[ "$DEPLOYED" = "$NEW" ] && { LOG "обновлений нет ($(echo "$NEW" | cut -c1-7))"; exit 0; }

# Диск маленький (10 ГБ): сборке нужно около 3 ГБ свободного места. Меньше PRUNE_BELOW_MB: чистим кэш Docker, журналы и кэш apt;
# меньше MIN_FREE_MB после чистки: не начинаем сборку, которая упадёт посередине (старая версия сайта продолжает работать).
PRUNE_BELOW_MB=${PRUNE_BELOW_MB:-4000}
MIN_FREE_MB=${MIN_FREE_MB:-2500}
free_mb() { df -Pk . | awk 'NR==2 {print int($4 / 1024)}'; }
clean_disk() { docker builder prune -af >/dev/null 2>&1; docker image prune -f >/dev/null 2>&1; journalctl --vacuum-size=50M >/dev/null 2>&1; apt-get clean >/dev/null 2>&1; }
if [ "$(free_mb)" -lt "$PRUNE_BELOW_MB" ]; then
  LOG "свободно $(free_mb) МБ, чищу кэш Docker и журналы"
  clean_disk
  if [ "$(free_mb)" -lt "$MIN_FREE_MB" ]; then
    LOG "ОШИБКА: свободно только $(free_mb) МБ (нужно $MIN_FREE_MB), обновление отменено. Увеличьте диск в панели REG.RU или освободите место."
    exit 1
  fi
fi

SHORT_OLD=$(echo "$DEPLOYED" | cut -c1-7); [ -n "$SHORT_OLD" ] || SHORT_OLD="нет данных"
LOG "собрано: $SHORT_OLD, на GitHub: $(echo "$NEW" | cut -c1-7); копия базы и сборка"
sh scripts/deploy/backup.sh || LOG "предупреждение: копия базы не создалась"

git merge --ff-only origin/main >/dev/null 2>&1 || { LOG "ОШИБКА: код на сервере изменён вручную, обновление отменено"; exit 1; }

if docker compose up -d --build app; then
  git rev-parse HEAD > .deployed
  # Настройки Caddy (deploy/Caddyfile) читаются файлом: подхватываем без остановки сайта, сбой тут не критичен.
  docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null 2>&1 || LOG "предупреждение: Caddy не перечитал настройки (docker compose restart caddy)"
  LOG "готово: сайт обновлён до $(git rev-parse --short HEAD)"
else
  LOG "ОШИБКА СБОРКИ: сайт продолжает работать на старой версии, код уже скачан ($(git rev-parse --short HEAD))"
  git reset -q --hard "$OLD"
  clean_disk
  exit 1
fi
clean_disk
exit 0
