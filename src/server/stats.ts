import { prisma } from "@/server/db";

/** Владелец сайта: адреса из переменной ADMIN_EMAILS (через запятую). Если переменная пуста, доступа нет ни у кого. */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.toLowerCase());
}

const DAY = 24 * 60 * 60 * 1000;

export interface SiteStats {
  users: { total: number; last7: number; last30: number; activeLast7: number; withMenu: number };
  menus: { total: number; last7: number };
  families: { households: number; members: number };
  usage: { pantryItems: number; favorites: number; customRecipes: number; pushDevices: number };
  perDay: { day: string; users: number; menus: number }[];
  generatedAt: string;
}

/** Только агрегированные числа: ни адресов, ни имён, ни содержимого меню здесь нет. */
export async function loadStats(): Promise<SiteStats> {
  const now = Date.now();
  const d7 = new Date(now - 7 * DAY);
  const d30 = new Date(now - 30 * DAY);
  const d14 = new Date(now - 14 * DAY);
  const [total, last7, last30, activeLast7, withMenu, menusTotal, menus7, households, members, pantryItems, favorites, customRecipes, pushDevices, usersRows, menusRows] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: d7 } } }),
    prisma.user.count({ where: { createdAt: { gte: d30 } } }),
    prisma.profile.count({ where: { updatedAt: { gte: d7 } } }),
    prisma.user.count({ where: { plans: { some: {} } } }),
    prisma.menuPlan.count(),
    prisma.menuPlan.count({ where: { createdAt: { gte: d7 } } }),
    prisma.household.count(),
    prisma.householdMember.count(),
    prisma.pantryItem.count(),
    prisma.favoriteRecipe.count(),
    prisma.recipe.count({ where: { userId: { not: null } } }),
    prisma.pushSubscription.count(),
    prisma.user.findMany({ where: { createdAt: { gte: d14 } }, select: { createdAt: true } }),
    prisma.menuPlan.findMany({ where: { createdAt: { gte: d14 } }, select: { createdAt: true } }),
  ]);
  const key = (d: Date) => d.toISOString().slice(0, 10);
  const perDayMap = new Map<string, { users: number; menus: number }>();
  for (let i = 13; i >= 0; i--) perDayMap.set(key(new Date(now - i * DAY)), { users: 0, menus: 0 });
  for (const r of usersRows) perDayMap.get(key(r.createdAt))!.users++;
  for (const r of menusRows) perDayMap.get(key(r.createdAt))!.menus++;
  return {
    users: { total, last7, last30, activeLast7, withMenu },
    menus: { total: menusTotal, last7: menus7 },
    families: { households, members },
    usage: { pantryItems, favorites, customRecipes, pushDevices },
    perDay: [...perDayMap].map(([day, v]) => ({ day, ...v })),
    generatedAt: new Date().toISOString(),
  };
}
