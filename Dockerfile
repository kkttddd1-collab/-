# Сборка и запуск «Самобранки» на своём сервере (см. README, раздел «Перенос на REG.RU»).
FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Слабому серверу (1 ГБ памяти) не хватает стандартного предела памяти Node: разрешаем до 2,5 ГБ (с подкачкой на диске, сборка медленнее, но проходит).
ARG BUILD_MEMORY_MB=2560
ENV NODE_OPTIONS=--max-old-space-size=${BUILD_MEMORY_MB}
# Сборка не обращается ни к базе, ни к внешним сайтам (шрифты лежат в пакетах).
RUN npx prisma generate \
 && npx next build \
 && cp -r .next/static .next/standalone/.next/static \
 && cp -r public .next/standalone/public
ENV NODE_OPTIONS=

# Боевые пакеты для запуска: миграции (prisma) и наполнение каталога (tsx). Без пакетов для разработки и без тех,
# что нужны только самому сайту (он берёт свои из .next/standalone): так образ меньше на ~700 МБ, что важно для диска 10 ГБ.
FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev --no-audit --no-fund \
 && npx prisma generate \
 && rm -rf node_modules/@next node_modules/next node_modules/@img node_modules/lucide-react node_modules/tesseract.js node_modules/tesseract.js-core \
           node_modules/exceljs node_modules/react node_modules/react-dom node_modules/@fontsource \
 && npm cache clean --force
# Проверка при сборке: всё, что импортирует prisma/seed.ts, находится без удалённых пакетов. Если нет, сборка упадёт здесь,
# а работающая версия сайта останется (иначе новый контейнер падал бы при запуске).
COPY tsconfig.json ./
COPY src ./src
RUN node node_modules/tsx/dist/cli.mjs -e "Promise.all([import('@prisma/client'),import('./src/data/products.ts'),import('./src/data/recipes.ts'),import('./src/data/cities.ts'),import('./src/data/stores.ts'),import('./src/services/price-providers/index.ts')]).then(()=>console.log('seed imports ok'))"

FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
# node_modules только для миграций (prisma) и наполнения каталога (tsx) при запуске; сайт запускается из standalone со своими пакетами.
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/package.json /app/tsconfig.json ./
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/src ./src
COPY --from=build /app/.next/standalone ./standalone
COPY deploy/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
EXPOSE 3000
ENTRYPOINT ["/entrypoint.sh"]
