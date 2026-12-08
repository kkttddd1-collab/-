import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { applyPatch, stable, type LiveDoc, type LiveShopping, type Patch, type PatchNote } from "@/domain/live-doc";
import { userDataSchema, type UserData } from "@/lib/schemas";
import { prisma } from "./db";
import { sharedStateSchema } from "./household";
import { loadUserData, lockUser, saveUserData, type Db, type Slice } from "./user-repo";

/** Меню и список покупок, которые лежат в профиле одним JSON-значением. */
interface LiveBlob {
  plan: LiveDoc["plan"];
  shopping: LiveShopping;
  planAt: number;
}

const EMPTY_SHOPPING: LiveShopping = { overrides: {}, checked: {}, manual: [] };

/** Устройство считается «рядом», если выходило на связь не позже этого времени назад. */
const PEER_WINDOW_MS = 90_000;
/** Запись о своём присутствии обновляем не чаще этого. */
const PRESENCE_EVERY_MS = 25_000;

const mapPatch = z.object({ set: z.record(z.string().max(300), z.unknown()).optional(), del: z.array(z.string().max(300)).max(5000).optional() }).strict();
const shoppingEdit = z
  .object({ overrides: mapPatch, checked: mapPatch, checkedAt: mapPatch, leftoverAdded: mapPatch, leftoverApplied: mapPatch, manual: mapPatch })
  .partial()
  .strict();
const planEdit = z
  .object({
    meta: z.object({ settings: z.unknown(), productOverrides: z.record(z.string(), z.string()).nullable().optional(), warnings: z.array(z.string()).optional() }).strict().optional(),
    days: mapPatch.optional(),
  })
  .strict();

/** Оболочка правки устройства; значения внутри проверяются после применения теми же схемами, что и обычное сохранение. */
export const patchSchema = z
  .object({
    plan: z
      .discriminatedUnion("kind", [
        z.object({ kind: z.literal("replace"), ifId: z.string().max(120).nullable(), at: z.number(), plan: z.unknown(), shopping: z.unknown() }).strict(),
        z.object({ kind: z.literal("edit"), planId: z.string().max(120), plan: planEdit.optional(), shopping: shoppingEdit.optional() }).strict(),
      ])
      .optional(),
    pantry: mapPatch.optional(),
    buyList: mapPatch.optional(),
    favorites: mapPatch.optional(),
    family: mapPatch.optional(),
    customStores: mapPatch.optional(),
    customPrices: mapPatch.optional(),
    customRecipes: mapPatch.optional(),
    storeLogos: mapPatch.optional(),
    settings: mapPatch.optional(),
    appearance: mapPatch.optional(),
  })
  .strict();

export function docFromData(data: UserData, live: Partial<LiveBlob> | null): LiveDoc {
  return {
    plan: live?.plan ?? null,
    planAt: live?.planAt ?? 0,
    shopping: live?.shopping ?? EMPTY_SHOPPING,
    pantry: data.pantry,
    buyList: data.buyList as LiveDoc["buyList"],
    favorites: data.favorites,
    family: data.family,
    customStores: data.customStores as unknown as LiveDoc["customStores"],
    customPrices: data.customPrices as unknown as LiveDoc["customPrices"],
    customRecipes: data.customRecipes as unknown as LiveDoc["customRecipes"],
    storeLogos: data.storeLogos,
    settings: data.settings as unknown as Record<string, unknown>,
    appearance: (data.appearance ?? {}) as Record<string, unknown>,
  };
}

export function dataFromDoc(doc: LiveDoc): UserData {
  return {
    settings: doc.settings,
    appearance: doc.appearance && Object.keys(doc.appearance).length ? doc.appearance : undefined,
    family: doc.family ?? [],
    pantry: doc.pantry ?? [],
    favorites: doc.favorites ?? [],
    customStores: doc.customStores ?? [],
    customPrices: doc.customPrices ?? [],
    customRecipes: doc.customRecipes ?? [],
    buyList: doc.buyList ?? [],
    storeLogos: doc.storeLogos ?? {},
  } as unknown as UserData;
}

/** Какие ключи документа соответствуют каким разделам хранилища. */
const SLICE_OF: Partial<Record<keyof LiveDoc, Slice>> = {
  settings: "settings",
  appearance: "settings",
  family: "family",
  pantry: "pantry",
  buyList: "buyList",
  storeLogos: "storeLogos",
  customStores: "stores",
  customPrices: "prices",
  customRecipes: "recipes",
  favorites: "favorites",
};

export function changedParts(before: LiveDoc, after: LiveDoc): { keys: Set<keyof LiveDoc>; slices: Set<Slice>; live: boolean } {
  const keys = new Set<keyof LiveDoc>();
  const slices = new Set<Slice>();
  for (const k of Object.keys(SLICE_OF) as (keyof LiveDoc)[]) {
    if (stable(before[k]) !== stable(after[k])) {
      keys.add(k);
      slices.add(SLICE_OF[k]!);
    }
  }
  const live = stable([before.plan, before.shopping, before.planAt]) !== stable([after.plan, after.shopping, after.planAt]);
  return { keys, slices, live };
}

function liveFromJson(v: Prisma.JsonValue | null | undefined): Partial<LiveBlob> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  return { plan: (o.plan as LiveDoc["plan"]) ?? null, shopping: (o.shopping as LiveShopping) ?? EMPTY_SHOPPING, planAt: typeof o.planAt === "number" ? o.planAt : 0 };
}

/** Текущий документ пользователя и его версия. `exists` = false, если профиля ещё нет (новый аккаунт). */
export async function loadLiveDoc(userId: string, db: Db = prisma): Promise<{ doc: LiveDoc; rev: number; exists: boolean }> {
  const [data, meta] = await Promise.all([loadUserData(userId, db), db.profile.findUnique({ where: { userId }, select: { rev: true, live: true } })]);
  return { doc: docFromData(data, liveFromJson(meta?.live)), rev: meta?.rev ?? 0, exists: !!meta };
}

export type SyncError = { status: number; error: string };

/** Накладывает правку устройства на актуальное состояние и сохраняет. Все записи — под блокировкой пользователя. */
export async function applyLivePatch(userId: string, patchRaw: z.infer<typeof patchSchema>): Promise<{ rev: number; doc: LiveDoc; notes: PatchNote[]; changed: boolean } | SyncError> {
  return prisma.$transaction(
    async (tx) => {
      await lockUser(tx, userId);
      const { doc, rev } = await loadLiveDoc(userId, tx);
      let result: ReturnType<typeof applyPatch>;
      try {
        result = applyPatch(doc, patchRaw as unknown as Patch);
      } catch {
        return { status: 400, error: "Некорректные данные синхронизации" };
      }
      const { keys, slices, live } = changedParts(doc, result.doc);
      if (!keys.size && !live) return { rev, doc, notes: result.notes, changed: false };

      // Проверяем только то, что изменила эта правка: чужие, ранее сохранённые данные не должны мешать сохранению.
      const parsed = userDataSchema.safeParse(dataFromDoc(result.doc));
      if (!parsed.success) {
        const bad = parsed.error.issues.find((i) => keys.has(i.path[0] as keyof LiveDoc));
        if (bad) return { status: 400, error: `Проверьте введённые данные: ${bad.message}` };
      }
      const data = parsed.success ? parsed.data : dataFromDoc(result.doc);
      if (live) {
        const l = sharedStateSchema.pick({ plan: true, shopping: true }).safeParse({ plan: result.doc.plan ?? null, shopping: result.doc.shopping ?? EMPTY_SHOPPING });
        if (!l.success) return { status: 400, error: `Меню или список покупок не прошли проверку: ${l.error.issues[0]?.message ?? ""}` };
      }

      await saveUserData(userId, data, { only: slices, tx });
      const blob: LiveBlob = { plan: result.doc.plan ?? null, shopping: result.doc.shopping ?? EMPTY_SHOPPING, planAt: result.doc.planAt ?? 0 };
      const upd = await tx.profile.update({
        where: { userId },
        data: { rev: { increment: 1 }, ...(live ? { live: blob as unknown as Prisma.InputJsonValue } : {}) },
        select: { rev: true },
      });
      // Отдаём то, что реально сохранилось (лишнее при записи отбрасывается), чтобы устройства не расходились с сервером.
      return { rev: upd.rev, doc: (await loadLiveDoc(userId, tx)).doc, notes: result.notes, changed: true };
    },
    { timeout: 20_000, maxWait: 10_000 },
  );
}

/**
 * Дешёвый опрос: версия профиля и сколько ещё устройств сейчас открыто. Документ отдаём, только если версия новее.
 * Присутствие устройства обновляем не чаще раза в ~25 с (обычной записью, не трогая «updatedAt» профиля).
 */
export async function pollLive(userId: string, device: string, clientRev: number, full: boolean) {
  const meta = await prisma.profile.findUnique({ where: { userId }, select: { rev: true, devices: true } });
  if (!meta) return { exists: false as const, rev: 0, peers: 0 };
  const now = Date.now();
  const devices = (meta.devices && typeof meta.devices === "object" && !Array.isArray(meta.devices) ? meta.devices : {}) as Record<string, number>;
  const peers = Object.entries(devices).filter(([d, t]) => d !== device && now - Number(t) < PEER_WINDOW_MS).length;
  if (!(now - Number(devices[device] ?? 0) < PRESENCE_EVERY_MS)) {
    const cutoff = BigInt(now - 10 * 60_000);
    await prisma.$executeRaw`
      UPDATE "Profile" SET "devices" =
        COALESCE((SELECT jsonb_object_agg(e.k, e.v) FROM jsonb_each(COALESCE("devices", '{}'::jsonb)) AS e(k, v) WHERE (e.v #>> '{}')::bigint > ${cutoff}::bigint), '{}'::jsonb)
        || jsonb_build_object(${device}::text, ${BigInt(now)}::bigint)
      WHERE "userId" = ${userId}`;
  }
  if (!full && meta.rev === clientRev) return { exists: true as const, rev: meta.rev, peers };
  const { doc, rev } = await loadLiveDoc(userId);
  return { exists: true as const, rev, peers, doc };
}

/** Количество устройств рядом для ответа на запись (без отдельного запроса: берём из последнего опроса). */
export async function peersOf(userId: string, device: string): Promise<number> {
  const meta = await prisma.profile.findUnique({ where: { userId }, select: { devices: true } });
  const devices = (meta?.devices && typeof meta.devices === "object" && !Array.isArray(meta.devices) ? meta.devices : {}) as Record<string, number>;
  const now = Date.now();
  return Object.entries(devices).filter(([d, t]) => d !== device && now - Number(t) < PEER_WINDOW_MS).length;
}
