import { groupVisitsByDay, type VisitDay } from "@/domain/visits";
import { prisma } from "@/server/db";

/** Владелец сайта: адреса из переменной ADMIN_EMAILS (через запятую). Если переменная пуста, доступа нет ни у кого. */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.toLowerCase());
}

const DAY = 24 * 60 * 60 * 1000;
/** Сутки считаем по московскому времени (UTC+3, без перехода на летнее). */
const MSK = 3 * 60 * 60 * 1000;
const mskDay = (t: number) => new Date(t + MSK).toISOString().slice(0, 10);
const startOfMskDay = (t: number) => Math.floor((t + MSK) / DAY) * DAY - MSK;

/** Адреса из тестов (мои проверки и автотесты) в статистику не входят. */
export const TEST_DOMAINS = ["t.io", "example.com", "test.local", "e2e.local"];
const realUser = { NOT: TEST_DOMAINS.map((d) => ({ email: { endsWith: `@${d}` } })) };

export interface SiteStats {
  users: { total: number; today: number; yesterday: number; last7: number; last30: number; activeToday: number; activeLast7: number; withMenu: number };
  menus: { total: number; today: number; last7: number };
  families: { households: number; members: number };
  usage: { pantryItems: number; favorites: number; customRecipes: number; pushDevices: number };
  perDay: { day: string; users: number; menus: number }[];
  generatedAt: string;
}

/** Только агрегированные числа: ни адресов, ни имён, ни содержимого меню здесь нет. */
export async function loadStats(): Promise<SiteStats> {
  const now = Date.now();
  const todayStart = new Date(startOfMskDay(now));
  const yesterdayStart = new Date(todayStart.getTime() - DAY);
  const d7 = new Date(now - 7 * DAY);
  const d30 = new Date(now - 30 * DAY);
  const d14 = new Date(todayStart.getTime() - 13 * DAY);
  const u = { user: realUser };
  const [total, today, yesterday, last7, last30, activeToday, activeLast7, withMenu, menusTotal, menusToday, menus7, households, members, pantryItems, favorites, customRecipes, pushDevices, usersRows, menusRows] = await Promise.all([
    prisma.user.count({ where: realUser }),
    prisma.user.count({ where: { ...realUser, createdAt: { gte: todayStart } } }),
    prisma.user.count({ where: { ...realUser, createdAt: { gte: yesterdayStart, lt: todayStart } } }),
    prisma.user.count({ where: { ...realUser, createdAt: { gte: d7 } } }),
    prisma.user.count({ where: { ...realUser, createdAt: { gte: d30 } } }),
    prisma.user.count({ where: { ...realUser, lastSeenAt: { gte: todayStart } } }),
    prisma.user.count({ where: { ...realUser, lastSeenAt: { gte: d7 } } }),
    prisma.user.count({ where: { ...realUser, plans: { some: {} } } }),
    prisma.menuPlan.count({ where: u }),
    prisma.menuPlan.count({ where: { ...u, createdAt: { gte: todayStart } } }),
    prisma.menuPlan.count({ where: { ...u, createdAt: { gte: d7 } } }),
    prisma.household.count({ where: { members: { some: u } } }),
    prisma.householdMember.count({ where: u }),
    prisma.pantryItem.count({ where: u }),
    prisma.favoriteRecipe.count({ where: u }),
    prisma.recipe.count({ where: { userId: { not: null }, ...u } }),
    prisma.pushSubscription.count({ where: u }),
    prisma.user.findMany({ where: { ...realUser, createdAt: { gte: d14 } }, select: { createdAt: true } }),
    prisma.menuPlan.findMany({ where: { ...u, createdAt: { gte: d14 } }, select: { createdAt: true } }),
  ]);
  const perDayMap = new Map<string, { users: number; menus: number }>();
  for (let i = 13; i >= 0; i--) perDayMap.set(mskDay(todayStart.getTime() - i * DAY + 1), { users: 0, menus: 0 });
  for (const r of usersRows) {
    const e = perDayMap.get(mskDay(r.createdAt.getTime()));
    if (e) e.users++;
  }
  for (const r of menusRows) {
    const e = perDayMap.get(mskDay(r.createdAt.getTime()));
    if (e) e.menus++;
  }
  return {
    users: { total, today, yesterday, last7, last30, activeToday, activeLast7, withMenu },
    menus: { total: menusTotal, today: menusToday, last7: menus7 },
    families: { households, members },
    usage: { pantryItems, favorites, customRecipes, pushDevices },
    perDay: [...perDayMap].map(([day, v]) => ({ day, ...v })),
    generatedAt: new Date().toISOString(),
  };
}

export interface UserRow {
  email: string;
  name: string | null;
  createdAt: string;
  /** Последний заход; null — после выкладки журнала человек ещё не заходил. */
  lastSeenAt: string | null;
  menus: number;
  family: boolean;
}

/** Список зарегистрированных для владельца (последние 300). Пароли и их хэши сюда не попадают. */
export async function loadUsers(sort: "seen" | "created" = "seen"): Promise<UserRow[]> {
  const rows = await prisma.user.findMany({
    where: realUser,
    orderBy: sort === "seen" ? [{ lastSeenAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }] : { createdAt: "desc" },
    take: 300,
    select: { email: true, name: true, createdAt: true, lastSeenAt: true, membership: { select: { userId: true } }, _count: { select: { plans: true } } },
  });
  return rows.map((r) => ({
    email: r.email,
    name: r.name,
    createdAt: r.createdAt.toISOString(),
    lastSeenAt: r.lastSeenAt?.toISOString() ?? null,
    menus: r._count.plans,
    family: !!r.membership,
  }));
}

/** Журнал заходов за последние дни (по Москве), до 500 записей: кто и когда открывал сайт. */
export async function loadVisits(days = 14): Promise<VisitDay[]> {
  const from = new Date(startOfMskDay(Date.now()) - (days - 1) * DAY);
  const rows = await prisma.visit.findMany({
    where: { at: { gte: from }, user: realUser },
    orderBy: { at: "desc" },
    take: 500,
    select: { at: true, user: { select: { email: true, name: true } } },
  });
  return groupVisitsByDay(rows.map((r) => ({ at: r.at.toISOString(), email: r.user.email, name: r.user.name })));
}

export interface SupportRow {
  id: string;
  email: string | null;
  message: string;
  page: string | null;
  createdAt: string;
  unread: boolean;
}

export async function loadSupport(): Promise<SupportRow[]> {
  const rows = await prisma.supportMessage.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return rows.map((r) => ({ id: r.id, email: r.email, message: r.message, page: r.page, createdAt: r.createdAt.toISOString(), unread: !r.readAt }));
}

export const countUnreadSupport = () => prisma.supportMessage.count({ where: { readAt: null } });
