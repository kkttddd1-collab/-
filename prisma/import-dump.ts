/**
 * Загрузка выгрузки (samobranka-dump.json из админки) в базу этого сервера.
 * Запуск: docker compose exec -T app node node_modules/tsx/dist/cli.mjs prisma/import-dump.ts < samobranka-dump.json
 * Всё в одной транзакции: таблицы очищаются и заполняются целиком (в порядке внешних ключей), при расхождении числа строк — откат.
 * Можно запускать повторно: каждый раз база заменяется содержимым файла.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const SKIP = ["_prisma_migrations", "RateLimit", "PasswordReset"];
const CHUNK = 500;

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function main() {
  const text = await readStdin();
  if (!text.trim()) throw new Error("Файл пуст. Запускайте с `< samobranka-dump.json`.");
  const dump = JSON.parse(text) as { version?: number; createdAt?: string; tables?: Record<string, Record<string, unknown>[]> };
  if (dump.version !== 1 || !dump.tables) throw new Error("Это не выгрузка Самобранки (version 1).");
  const names = Object.keys(dump.tables);

  const target = (
    await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`
  )
    .map((r) => r.table_name)
    .filter((n) => !SKIP.includes(n));
  const missing = names.filter((n) => !target.includes(n));
  if (missing.length) throw new Error(`В базе сервера нет таблиц: ${missing.join(", ")}. Обновите код сервера (git pull, docker compose up -d --build).`);
  const absent = target.filter((n) => !names.includes(n));
  if (absent.length) throw new Error(`В выгрузке нет таблиц: ${absent.join(", ")}. Сделайте выгрузку заново на актуальной версии сайта.`);

  const cols = await prisma.$queryRaw<{ table_name: string; column_name: string }[]>`
    SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'`;
  for (const n of names) {
    const first = dump.tables[n][0];
    if (!first) continue;
    const have = new Set(cols.filter((c) => c.table_name === n).map((c) => c.column_name));
    const extra = Object.keys(first).filter((k) => !have.has(k));
    if (extra.length) throw new Error(`Таблица ${n}: в выгрузке есть поля, которых нет в базе сервера (${extra.join(", ")}). Обновите код сервера.`);
  }

  // порядок вставки: сначала таблицы, на которые ссылаются другие (по внешним ключам), чтобы не нужны были права суперпользователя
  const fks = await prisma.$queryRaw<{ child: string; parent: string }[]>`
    SELECT cl.relname AS child, pl.relname AS parent FROM pg_constraint c
    JOIN pg_class cl ON cl.oid = c.conrelid JOIN pg_class pl ON pl.oid = c.confrelid
    JOIN pg_namespace ns ON ns.oid = cl.relnamespace
    WHERE c.contype = 'f' AND ns.nspname = 'public'`;
  const order: string[] = [];
  const left = new Set(names);
  while (left.size) {
    const ready = [...left].filter((n) => fks.every((f) => f.child !== n || f.parent === n || !left.has(f.parent)));
    if (!ready.length) throw new Error(`Циклические связи между таблицами: ${[...left].join(", ")}`);
    for (const n of ready.sort()) {
      order.push(n);
      left.delete(n);
    }
  }

  console.log(`Выгрузка от ${dump.createdAt ?? "?"}: ${names.length} таблиц.`);
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(`TRUNCATE ${names.map((n) => `"${n}"`).join(", ")} CASCADE`);
      for (const n of order) {
        const rows = dump.tables![n];
        for (let i = 0; i < rows.length; i += CHUNK) {
          await tx.$executeRawUnsafe(`INSERT INTO "${n}" SELECT * FROM json_populate_recordset(null::"${n}", $1::json)`, JSON.stringify(rows.slice(i, i + CHUNK)));
        }
        const got = (await tx.$queryRawUnsafe<{ n: number }[]>(`SELECT count(*)::int AS n FROM "${n}"`))[0].n;
        if (got !== rows.length) throw new Error(`Таблица ${n}: в файле ${rows.length} строк, загружено ${got}. Откат.`);
        console.log(`  ${n.padEnd(22)} ${String(got).padStart(7)}`);
      }
    },
    { timeout: 10 * 60 * 1000, maxWait: 60_000 },
  );
  const users = await prisma.user.count();
  console.log(`Готово. Пользователей в базе: ${users}.`);
}

main()
  .catch((e) => {
    console.error("ОШИБКА:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
