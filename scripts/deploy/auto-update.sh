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
[ "$OLD" = "$NEW" ] && { LOG "обновлений нет ($(echo "$OLD" | cut -c1-7))"; exit 0; }

# на диске должно быть хотя бы 2 ГБ свободно, иначе сборка упадёт посередине
FREE_KB=$(df -Pk . | awk 'NR==2 {print $4}')
if [ "$FREE_KB" -lt 2097152 ]; then
  LOG "мало места на диске ($((FREE_KB / 1024)) МБ), чищу кэш сборки"
  docker builder prune -af >/dev/null 2>&1; docker image prune -f >/dev/null 2>&1
  FREE_KB=$(df -Pk . | awk 'NR==2 {print $4}')
  [ "$FREE_KB" -lt 2097152 ] && { LOG "ОШИБКА: места всё ещё мало, обновление отменено"; exit 1; }
fi

LOG "новый код: $(echo "$OLD" | cut -c1-7) -> $(echo "$NEW" | cut -c1-7), копия базы и сборка"
sh scripts/deploy/backup.sh || LOG "предупреждение: копия базы не создалась"

git merge --ff-only origin/main >/dev/null 2>&1 || { LOG "ОШИБКА: код на сервере изменён вручную, обновление отменено"; exit 1; }

if docker compose up -d --build app; then
  LOG "готово: сайт обновлён до $(git rev-parse --short HEAD)"
else
  LOG "ОШИБКА СБОРКИ: сайт продолжает работать на старой версии, код уже скачан ($(git rev-parse --short HEAD))"
  git reset -q --hard "$OLD"
  exit 1
fi
docker builder prune -f >/dev/null 2>&1; docker image prune -f >/dev/null 2>&1
exit 0
