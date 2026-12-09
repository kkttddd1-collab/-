#!/bin/sh
# При каждом запуске: применить миграции базы, заполнить каталог, если он пуст, и запустить сайт.
set -e
echo "Самобранка: миграции базы…"
node node_modules/prisma/build/index.js migrate deploy
echo "Самобранка: каталог…"
SEED_ONLY_IF_EMPTY=1 node node_modules/tsx/dist/cli.mjs prisma/seed.ts
echo "Самобранка: запуск сайта."
exec node standalone/server.js
