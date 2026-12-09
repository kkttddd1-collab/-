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

FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
# Полный node_modules нужен для миграций (prisma) и наполнения каталога (tsx) при запуске.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json /app/tsconfig.json ./
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/src ./src
COPY --from=build /app/.next/standalone ./standalone
COPY deploy/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
EXPOSE 3000
ENTRYPOINT ["/entrypoint.sh"]
