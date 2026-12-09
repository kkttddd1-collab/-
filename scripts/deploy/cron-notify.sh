#!/bin/sh
# Ежедневный запуск напоминаний о сроках годности и очистки старого журнала заходов.
# В расписание (crontab -e) добавьте строку:  0 7 * * * /путь/к/проекту/scripts/deploy/cron-notify.sh >> /var/log/samobranka-cron.log 2>&1
set -e
cd "$(dirname "$0")/../.."
docker compose exec -T app node -e "fetch('http://localhost:3000/api/cron/notify',{headers:{authorization:'Bearer '+process.env.CRON_SECRET}}).then(async r=>{console.log(new Date().toISOString(),r.status,await r.text());process.exit(r.ok?0:1)})"
