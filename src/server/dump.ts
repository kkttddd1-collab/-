import { prisma } from "@/server/db";

/** Таблицы, которые в выгрузку не входят: служебные и временные. */
export const DUMP_SKIP = ["_prisma_migrations", "RateLimit", "PasswordReset"];

/** Сколько строк за один запрос; таблицы с тяжёлым JSON берём маленькими порциями (лимит ответа Vercel 4,5 МБ). */
export const DUMP_PAGE: Record<string, number> = { MenuPlan: 20, Household: 20, Recipe: 200 };
export const DUMP_PAGE_DEFAULT = 1000;

export async function dumpTables(): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ table_name: string }[]>`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`;
  return rows.map((r) => r.table_name).filter((n) => !DUMP_SKIP.includes(n));
}

export async function dumpList(): Promise<{ table: string; count: number; page: number }[]> {
  const out: { table: string; count: number; page: number }[] = [];
  for (const table of await dumpTables()) {
    // имя таблицы взято из information_schema, а не из запроса
    const r = await prisma.$queryRawUnsafe<{ n: number }[]>(`SELECT count(*)::int AS n FROM "${table}"`);
    out.push({ table, count: r[0]?.n ?? 0, page: DUMP_PAGE[table] ?? DUMP_PAGE_DEFAULT });
  }
  return out;
}

export async function dumpRows(table: string, offset: number, limit: number): Promise<unknown[]> {
  if (!(await dumpTables()).includes(table)) throw new Error("unknown table");
  if (!Number.isInteger(offset) || !Number.isInteger(limit) || offset < 0 || limit < 1 || limit > 5000) throw new Error("bad range");
  const rows = await prisma.$queryRawUnsafe<{ r: unknown }[]>(
    `SELECT to_jsonb(t) AS r FROM "${table}" t ORDER BY to_jsonb(t)::text OFFSET ${offset} LIMIT ${limit}`,
  );
  return rows.map((x) => x.r);
}
