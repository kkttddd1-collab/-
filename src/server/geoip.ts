import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Город по IP-адресу без внешних сервисов: бесплатная база DB-IP City Lite (CC BY 4.0), только российские диапазоны.
 * Файл кладёт на сервер scripts/deploy/update-geoip.sh; нет файла — просто отвечаем null, сайт работает как раньше.
 * Адрес человека никуда не передаётся и не сохраняется.
 */
export interface GeoDb {
  v4s: Float64Array;
  v4e: Float64Array;
  v4c: Uint16Array;
  v6s: bigint[];
  v6e: bigint[];
  v6c: Uint16Array;
  names: string[];
}

/** IPv4 → число, IPv6 → число (BigInt); всё остальное — null. IPv4 внутри IPv6 (::ffff:1.2.3.4) считается как IPv4. */
export function parseIp(ip: string): { v: 4; n: number } | { v: 6; n: bigint } | null {
  const s = ip.trim().toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  const v4 = (t: string) => {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(t);
    if (!m) return null;
    const p = m.slice(1).map(Number);
    return p.some((x) => x > 255) ? null : ((p[0] * 256 + p[1]) * 256 + p[2]) * 256 + p[3];
  };
  const direct = v4(s);
  if (direct !== null) return { v: 4, n: direct };
  if (!s.includes(":")) return null;
  const mapped = /^(?:0*:)*:ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(s);
  if (mapped) {
    const n = v4(mapped[1]);
    return n === null ? null : { v: 4, n };
  }
  let head = s;
  let tail = "";
  const dbl = s.indexOf("::");
  if (dbl >= 0) {
    if (s.indexOf("::", dbl + 1) >= 0) return null;
    head = s.slice(0, dbl);
    tail = s.slice(dbl + 2);
  }
  const hs = head ? head.split(":") : [];
  const ts = tail ? tail.split(":") : [];
  const groups = dbl >= 0 ? [...hs, ...Array(8 - hs.length - ts.length).fill("0"), ...ts] : hs;
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return { v: 6, n: groups.reduce((a, g) => (a << BigInt(16)) + BigInt(parseInt(g, 16)), BigInt(0)) };
}

function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Разбор CSV DB-IP: «начало, конец, континент, страна, регион, город, …». Берём только страну RU и непустой город. */
export function buildGeoDb(csv: string): GeoDb {
  const names: string[] = [];
  const nameIdx = new Map<string, number>();
  const idOf = (c: string) => {
    let i = nameIdx.get(c);
    if (i === undefined) {
      i = names.length;
      names.push(c);
      nameIdx.set(c, i);
    }
    return i;
  };
  const r4: [number, number, number][] = [];
  const r6: [bigint, bigint, number][] = [];
  for (const line of csv.split("\n")) {
    if (!line) continue;
    const f = splitCsv(line.trim());
    if (f.length < 6 || f[3].trim().toUpperCase() !== "RU") continue;
    const city = f[5].trim().toLowerCase();
    if (!city) continue;
    const a = parseIp(f[0]);
    const b = parseIp(f[1]);
    if (!a || !b || a.v !== b.v) continue;
    if (a.v === 4) r4.push([a.n, (b as { n: number }).n, idOf(city)]);
    else r6.push([a.n, (b as { n: bigint }).n, idOf(city)]);
  }
  r4.sort((x, y) => x[0] - y[0]);
  r6.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  return {
    v4s: Float64Array.from(r4, (r) => r[0]),
    v4e: Float64Array.from(r4, (r) => r[1]),
    v4c: Uint16Array.from(r4, (r) => r[2]),
    v6s: r6.map((r) => r[0]),
    v6e: r6.map((r) => r[1]),
    v6c: Uint16Array.from(r6, (r) => r[2]),
    names,
  };
}

function search<T extends number | bigint>(starts: ArrayLike<T>, ends: ArrayLike<T>, x: T): number {
  let lo = 0;
  let hi = starts.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid] <= x) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found >= 0 && x <= ends[found] ? found : -1;
}

/** Название города (английское, строчными буквами) или null. */
export function findCity(db: GeoDb, ip: string): string | null {
  const p = parseIp(ip);
  if (!p) return null;
  if (p.v === 4) {
    const i = search(db.v4s, db.v4e, p.n);
    return i < 0 ? null : db.names[db.v4c[i]];
  }
  const i = search(db.v6s, db.v6e, p.n);
  return i < 0 ? null : db.names[db.v6c[i]];
}

let cache: { file: string; mtime: number; checkedAt: number; db: GeoDb | null } | null = null;

/** База с диска: читается один раз, раз в час проверяем, не обновили ли файл. Нет файла — null. */
export function loadGeoDb(): GeoDb | null {
  const file = process.env.GEOIP_FILE || path.join(process.cwd(), "geo", "ru.csv");
  const now = Date.now();
  if (cache && cache.file === file && now - cache.checkedAt < 3_600_000) return cache.db;
  try {
    if (!existsSync(file)) {
      cache = { file, mtime: 0, checkedAt: now, db: null };
      return null;
    }
    const mtime = statSync(file).mtimeMs;
    if (cache && cache.file === file && cache.mtime === mtime) {
      cache.checkedAt = now;
      return cache.db;
    }
    cache = { file, mtime, checkedAt: now, db: buildGeoDb(readFileSync(file, "utf8")) };
  } catch {
    cache = { file, mtime: 0, checkedAt: now, db: null };
  }
  return cache.db;
}

export function cityByIp(ip: string): string | null {
  const db = loadGeoDb();
  return db ? findCity(db, ip) : null;
}
