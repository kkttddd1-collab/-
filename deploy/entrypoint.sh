#!/bin/sh
# При каждом запуске: применить миграции базы, обновить каталог и цены из кода (так новые продукты и цены доходят до сервера после git pull и пересборки) и запустить сайт.
set -e
echo "Самобранка: миграции базы…"
node node_modules/prisma/build/index.js migrate deploy
echo "Самобранка: каталог…"
node node_modules/tsx/dist/cli.mjs prisma/seed.ts
echo "Самобранка: запуск сайта."
exec node standalone/server.js
