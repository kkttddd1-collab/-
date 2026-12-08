"use client";

import { toast } from "sonner";
import { diffDoc, isEmptyPatch, mergeFirst, rebase, type LiveDoc, type Patch, type PatchNote } from "@/domain/live-doc";
import type { MenuPlan } from "@/domain/types";
import { docOfState, normalizeServerDoc, planSignature, stateChanges, SYNC_BASE_KEY, type LiveSlices } from "@/lib/live-state";
import { commitPantry, useApp, type ShoppingState } from "@/store/app-store";
import { useSyncStatus } from "./sync-status";

/**
 * Живая синхронизация устройства с аккаунтом.
 *
 * Устройство помнит `base` — последнее состояние, на котором оно согласилось с сервером. Правка = разница между
 * текущим состоянием и `base`. Её принимает сервер, накладывает на актуальное состояние (там могут быть правки
 * с других устройств) и возвращает результат; устройство накладывает на него свои ещё не отправленные правки.
 * Опрос частый (≈2,5 с), пока рядом открыто другое устройство или только что были правки, иначе редкий.
 */

/** Как часто спрашивать сервер, когда «жарко» (рядом другое устройство или недавно правили), и когда тихо. */
const FAST_MS = 2_500;
const SLOW_MS = 15_000;
/** Сколько после последней правки/возвращения на вкладку считаем «жарким» временем. */
const HOT_MS = 20_000;
/** Пауза после правки перед отправкой (чтобы пачка быстрых нажатий ушла одним запросом) и минимум между отправками. */
const SEND_DELAY_MS = 400;
const MIN_POST_GAP_MS = 1_000;

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

interface PollReply {
  exists: boolean;
  rev: number;
  peers: number;
  doc?: LiveDoc;
}
interface PostReply {
  rev: number;
  doc: LiveDoc;
  notes: PatchNote[];
  peers: number;
}

/** Подпись меню, пришедшего с другого устройства: историю меню уже сохранило то устройство, повторять не нужно. */
let remoteSig = "";
export const isRemotePlan = (plan: MenuPlan | null, shopping: ShoppingState | null) => !!remoteSig && remoteSig === planSignature(plan, shopping);

let memoryDevice: string | null = null;
/** Идентификатор этой вкладки/устройства: нужен серверу, чтобы понимать, сколько устройств открыто одновременно. */
function deviceId(): string {
  const make = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);
  try {
    let id = sessionStorage.getItem("smart-cart-device");
    if (!id || !/^[\w-]{8,64}$/.test(id)) {
      id = make();
      sessionStorage.setItem("smart-cart-device", id);
    }
    return id;
  } catch {
    return (memoryDevice ??= make());
  }
}

/** На новом устройстве текущего меню нет, а в аккаунте оно не сохранено — открываем последнее из истории профиля. */
async function restoreLatestPlan(): Promise<void> {
  if (useApp.getState().plan || useApp.getState().household) return;
  try {
    const list = await fetch("/api/me/plans");
    if (!list.ok) return;
    const first = ((await list.json()) as { plans?: { id: string }[] }).plans?.[0];
    if (!first) return;
    const one = await fetch(`/api/me/plans/${encodeURIComponent(first.id)}`);
    if (!one.ok) return;
    const body = (await one.json()) as { plan?: unknown; shopping?: unknown };
    const p = body.plan as MenuPlan;
    // За время запросов человек мог составить меню сам — его не трогаем.
    if (useApp.getState().plan || !p || !Array.isArray(p.days) || typeof p.settings !== "object" || typeof p.id !== "string") return;
    useApp.getState().loadFromHistory({ plan: p, shopping: { ...(body.shopping as ShoppingState) } });
    toast("Открыли ваше последнее меню из профиля");
  } catch {
    /* история необязательна: без неё сервис работает как раньше */
  }
}

const NOTE_TEXT: Record<PatchNote, string> = {
  plan_replaced: "Меню заменили на другом устройстве — ваши последние правки к прежнему меню не сохранились.",
  plan_stale: "На другом устройстве уже есть более новое меню — оставили его.",
  plan_clear_skipped: "Меню не убрали: на другом устройстве уже составлено новое.",
};

/** То, от чего зависит содержимое документа: если все ссылки прежние, сравнивать документы незачем. */
const refsOf = (s: ReturnType<typeof useApp.getState>): unknown[] => [
  s.household,
  s.settings,
  s.appearance,
  s.plan,
  s.shopping,
  s.pantry,
  s.buyList,
  s.favorites,
  s.family,
  s.customStores,
  s.customPrices,
  s.customRecipes,
  s.storeLogos,
];
const sameRefs = (a: unknown[] | null, b: unknown[]) => !!a && a.length === b.length && a.every((x, i) => x === b[i]);

const slicesOf = (s: ReturnType<typeof useApp.getState>) => s as unknown as LiveSlices;

export interface SyncHooks {
  /** Сервер ответил «войдите»: вход мог быть аннулирован. */
  onUnauthorized: () => void;
}

/** Запускает синхронизацию для вошедшего пользователя. Возвращает функцию остановки. */
export function startSync(userId: string, hooks: SyncHooks): () => void {
  const device = deviceId();
  const status = useSyncStatus.getState;
  let stopped = false;
  let busy = false;
  let again = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let base: LiveDoc | null = null;
  let rev = 0;
  let peers = 0;
  let failures = 0;
  let lastEdit = 0;
  let lastActive = Date.now();
  let lastPost = 0;
  let cleanRefs: unknown[] | null = null;
  let applying = false;
  let lastToast = { text: "", at: 0 };

  const say = (text: string, level: "info" | "error" = "info") => {
    if (lastToast.text === text && Date.now() - lastToast.at < 60_000) return;
    lastToast = { text, at: Date.now() };
    if (level === "error") toast.error(text);
    else toast(text);
  };

  function loadBase() {
    try {
      const raw = localStorage.getItem(SYNC_BASE_KEY);
      if (!raw) return;
      const j = JSON.parse(raw) as { v?: number; owner?: string; rev?: number; base?: LiveDoc };
      // Снимок годится, только если он от этого же аккаунта и данные на устройстве тоже его.
      if (j.v === 1 && j.owner === userId && typeof j.rev === "number" && j.base && typeof j.base === "object" && useApp.getState().syncOwner === userId) {
        base = j.base;
        rev = j.rev;
      }
    } catch {
      /* битый снимок — начнём с чистого слияния */
    }
  }
  function saveBase() {
    try {
      localStorage.setItem(SYNC_BASE_KEY, JSON.stringify({ v: 1, owner: userId, rev, base }));
    } catch {
      // Не хватило места — лучше без снимка, чем со старым: после перезагрузки данные просто объединятся.
      try {
        localStorage.removeItem(SYNC_BASE_KEY);
      } catch {
        /* нечего делать */
      }
    }
  }

  /** Привести устройство к документу `next`: заменяются только те части, что действительно отличаются. */
  function applyToStore(next: LiveDoc, cur: LiveDoc): { changed: boolean; planChanged: boolean; hadPlan: boolean } {
    const s = useApp.getState();
    const ch = stateChanges(next, cur, s);
    const patch: Record<string, unknown> = { ...ch.set };
    if (ch.pantry) Object.assign(patch, commitPantry(s.pantry, ch.pantry, s.pantryDeleted));
    if (!Object.keys(patch).length) return { changed: false, planChanged: false, hadPlan: !!s.plan };
    if ("plan" in patch || "shopping" in patch) remoteSig = planSignature((patch.plan as MenuPlan | null | undefined) ?? s.plan, (patch.shopping as ShoppingState | undefined) ?? s.shopping);
    applying = true;
    try {
      useApp.setState(patch);
    } finally {
      applying = false;
    }
    return { changed: true, planChanged: ch.planChanged, hadPlan: !!s.plan };
  }

  async function call<T>(url: string, init?: RequestInit): Promise<T> {
    const r = await fetch(url, { cache: "no-store", ...init });
    if (!r.ok) {
      const err = (await r.json().catch(() => null)) as { error?: string } | null;
      throw new HttpError(r.status, err?.error ?? "Ошибка сервера");
    }
    return (await r.json()) as T;
  }

  /** Принять ответ сервера: свои ещё не отправленные правки (`sent` → сейчас) остаются поверх. */
  function receive(serverDoc: LiveDoc, newRev: number, sent: LiveDoc, notes: PatchNote[], newPeers: number) {
    const srv = normalizeServerDoc(serverDoc);
    const cur = docOfState(slicesOf(useApp.getState()));
    const merged = rebase(srv, sent, cur);
    const r = applyToStore(merged, cur);
    base = srv;
    rev = newRev;
    cleanRefs = null;
    saveBase();
    setPeers(newPeers);
    if (r.changed && newPeers > 0) useSyncStatus.setState({ remoteAt: Date.now() });
    if (r.planChanged && r.hadPlan) say("Меню обновлено с другого устройства");
    for (const n of new Set(notes)) say(NOTE_TEXT[n]);
  }

  function setPeers(n: number) {
    peers = n;
    if (status().peers !== n) useSyncStatus.setState({ peers: n });
  }

  /** Первая синхронизация на устройстве: у нас нет снимка «что уже согласовано». */
  async function firstSync() {
    status().set("loading");
    let r = await call<PollReply>(`/api/sync?device=${device}&full=1`);
    // На устройстве остались данные другого аккаунта — они не должны попасть в этот.
    const owner = useApp.getState().syncOwner;
    if (owner && owner !== userId) useApp.getState().clearPersonal();
    if (!r.exists) {
      // Новый аккаунт: переносим то, что человек ввёл до регистрации.
      const put = await fetch("/api/me", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(useApp.getState().userData()) });
      if (!put.ok) throw new HttpError(put.status, "Не удалось сохранить данные в профиль");
      for (const h of useApp.getState().localHistory.slice(0, 10)) {
        await fetch("/api/me/plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: h.title, plan: h.plan, shopping: h.shopping, usedCost: h.usedCost, purchaseCost: h.purchaseCost }),
        }).catch(() => {});
      }
      useApp.setState({ localHistory: [] });
      r = await call<PollReply>(`/api/sync?device=${device}&full=1`);
      if (!r.exists || !r.doc) throw new HttpError(500, "Не удалось загрузить профиль");
    }
    if (!r.doc) throw new HttpError(500, "Не удалось загрузить профиль");
    const srv = normalizeServerDoc(r.doc);
    const s = useApp.getState();
    const local = docOfState(slicesOf(s));
    const merged = mergeFirst(srv, local, s.syncOwner === userId);
    const res = applyToStore(merged, local);
    base = srv;
    rev = r.rev;
    cleanRefs = null;
    useApp.getState().setSyncOwner(userId);
    saveBase();
    setPeers(r.peers);
    if (res.planChanged && !res.hadPlan) say("Открыли ваше текущее меню из профиля");
    // В профиле меню не хранилось (аккаунт старше этой версии) — берём последнее из истории, как раньше.
    if (!merged.plan && !useApp.getState().plan) void restoreLatestPlan();
  }

  async function step() {
    const s = useApp.getState();
    const refs = refsOf(s);
    let patch: Patch = {};
    let sent: LiveDoc = base!;
    if (!sameRefs(cleanRefs, refs)) {
      sent = docOfState(slicesOf(s));
      patch = diffDoc(base!, sent, Date.now());
      cleanRefs = isEmptyPatch(patch) ? refs : null;
    }
    if (!isEmptyPatch(patch)) {
      status().set("saving");
      const body = JSON.stringify({ device, patch });
      const hidden = document.visibilityState === "hidden";
      const r = await call<PostReply>("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: hidden && body.length < 60_000 });
      lastPost = Date.now();
      receive(r.doc, r.rev, sent, r.notes ?? [], r.peers ?? 0);
      return;
    }
    // Тихая вкладка не опрашивает сервер; когда на неё вернутся, опрос произойдёт сразу.
    if (document.visibilityState === "hidden") return;
    const r = await call<PollReply>(`/api/sync?device=${device}&rev=${rev}`);
    if (!r.exists) {
      base = null; // профиль исчез на сервере — начнём заново
      return;
    }
    setPeers(r.peers);
    if (r.doc) receive(r.doc, r.rev, base!, [], r.peers);
  }

  async function tick() {
    if (stopped || busy) {
      if (busy) again = true;
      return;
    }
    busy = true;
    again = false;
    try {
      if (!base) {
        await firstSync();
        // Своё, чего нет в профиле (меню, составленное до входа), отправляем сразу.
        lastEdit = Date.now();
        again = true;
      } else await step();
      failures = 0;
      if (!stopped) status().set("synced");
    } catch (e) {
      failures++;
      if (stopped) return;
      if (e instanceof HttpError && e.status === 401) {
        status().set("error");
        hooks.onUnauthorized();
      } else if (!(e instanceof HttpError) || e.status === 429) {
        // Нет связи или слишком часто: тихо ждём и пробуем снова, правки лежат на устройстве.
        status().set(navigator.onLine ? "error" : "offline");
        if (navigator.onLine && !(e instanceof TypeError)) console.error("sync", e instanceof Error ? e.message : "error");
        if (!base && navigator.onLine) say("Не удалось загрузить данные профиля. Изменения сохраняются на этом устройстве.", "error");
      } else {
        status().set("error");
        say(base ? `Не удалось сохранить в профиль: ${e.message}` : "Не удалось загрузить данные профиля. Изменения сохраняются на этом устройстве.", "error");
      }
    } finally {
      busy = false;
      if (!stopped) schedule(again ? SEND_DELAY_MS : undefined);
    }
  }

  function nextDelay(): number {
    if (failures) return Math.min(60_000, 3_000 * 2 ** Math.min(failures - 1, 5));
    if (document.visibilityState === "hidden") return 30_000;
    const hot = peers > 0 || Date.now() - Math.max(lastEdit, lastActive) < HOT_MS;
    return hot ? FAST_MS : SLOW_MS;
  }
  function schedule(ms: number = nextDelay()) {
    if (stopped) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void tick(), Math.max(0, ms));
  }
  /** Сделать шаг как можно скорее (но не чаще, чем раз в секунду отправлять). */
  function poke(ms: number) {
    if (stopped) return;
    if (busy) {
      again = true;
      return;
    }
    schedule(Math.max(ms, lastPost + MIN_POST_GAP_MS - Date.now()));
  }

  loadBase();

  const unsubscribe = useApp.subscribe((s, p) => {
    if (applying || !base) return;
    if (sameRefs(refsOf(p), refsOf(s))) return;
    lastEdit = Date.now();
    if (!navigator.onLine) status().set("offline");
    else if (status().status === "synced") status().set("saving");
    poke(SEND_DELAY_MS);
  });
  const onVisible = () => {
    if (document.visibilityState === "visible") lastActive = Date.now();
    // Вернулись на вкладку — сразу подтягиваем чужое; ушли — отправляем то, что не успело уйти.
    poke(0);
  };
  const onOnline = () => {
    failures = 0;
    lastActive = Date.now();
    poke(0);
  };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onVisible);
  window.addEventListener("online", onOnline);
  schedule(0);

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    unsubscribe();
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", onVisible);
    window.removeEventListener("online", onOnline);
    useSyncStatus.setState({ peers: 0, remoteAt: 0 });
  };
}
