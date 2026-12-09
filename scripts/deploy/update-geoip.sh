#!/bin/sh
# Скачивает бесплатную базу DB-IP City Lite и оставляет из неё только российские диапазоны: geo/ru.csv.
# Нужна для подсказки «Похоже, вы в городе …». Запуск вручную: sh scripts/deploy/update-geoip.sh
# Раз в месяц база обновляется — расписание см. README («Город по IP»). Ошибка скачивания ничего не ломает.
set -e
cd "$(dirname "$0")/../.."
mkdir -p geo
TMP="geo/dbip.csv.gz"
OK=""
for M in "$(date +%Y-%m)" "$(date -d '-1 month' +%Y-%m 2>/dev/null || true)"; do
  [ -n "$M" ] || continue
  if curl -fsSL --max-time 600 -o "$TMP" "https://download.db-ip.com/free/dbip-city-lite-$M.csv.gz"; then OK=1; break; fi
done
if [ -z "$OK" ]; then echo "ОШИБКА: не удалось скачать базу DB-IP (старый файл, если был, оставлен)" >&2; rm -f "$TMP"; exit 1; fi
gunzip -c "$TMP" | grep -E '^"?[0-9a-fA-F:.]+"?,"?[0-9a-fA-F:.]+"?,"?[A-Z]{2}"?,"?RU"?,' > geo/ru.csv.tmp || true
rm -f "$TMP"
# слишком маленький файл — значит, формат другой или скачалось не то
if [ "$(wc -c < geo/ru.csv.tmp)" -lt 100000 ]; then echo "ОШИБКА: в базе мало российских диапазонов, файл не заменён" >&2; rm -f geo/ru.csv.tmp; exit 1; fi
mv geo/ru.csv.tmp geo/ru.csv
echo "Готово: geo/ru.csv ($(du -h geo/ru.csv | cut -f1), строк: $(wc -l < geo/ru.csv))"
