// Подбор фотографий блюд на Wikimedia Commons (свободные лицензии, без ключей).
// Запуск: node scripts/fetch-photos.mjs [id ...] — результат в src/data/photos.json (уже найденные не трогает, кроме указанных id).
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const UA = "SmartCartPhotoBot/1.0 (personal recipe planner; contact via repository)";
const OUT = new URL("../src/data/photos.json", import.meta.url);
const src = readFileSync(new URL("../src/data/photo-queries.ts", import.meta.url), "utf8");
const queries = Object.fromEntries([...src.matchAll(/([a-z_0-9]+): "([^"]+)"/g)].map((m) => [m[1], m[2]]));
const only = process.argv.slice(2);
const result = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};

const BAD = /\b(map|diagram|logo|flag|icon|label|sign|stamp|poster|painting|drawing|illustration|cover|book|menu|chart|graph|packaging|package|can|bottle|factory|market|shop|store|restaurant|truck|cart|plant|field|tree|flower|animal|cow|pig|sheep|bird|fish tank|aquarium|shell)\b/i;
const strip = (s) => (s ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, " ").trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search(query) {
  const url = "https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({
    action: "query", format: "json", generator: "search", gsrsearch: `${query} filetype:bitmap`, gsrnamespace: "6", gsrlimit: "20",
    prop: "imageinfo", iiprop: "url|size|extmetadata", iiurlwidth: "800", iiextmetadatafilter: "Artist|LicenseShortName|ImageDescription|Credit",
  });
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429) { await sleep(8000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return Object.values(json.query?.pages ?? {}).sort((a, b) => a.index - b.index);
  }
  throw new Error("rate limited");
}

function score(page, query) {
  const info = page.imageinfo?.[0];
  if (!info?.thumburl) return -1;
  const title = page.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, "");
  if (!/\.(jpe?g|png|webp)$/i.test(page.title)) return -1;
  if (BAD.test(title)) return -1;
  const { width: w, height: h } = info;
  if (w < 700 || h < 450) return -1;
  const ratio = w / h;
  if (ratio < 1.1 || ratio > 2.2) return -1;
  const text = `${title} ${strip(info.extmetadata?.ImageDescription?.value)}`.toLowerCase();
  const words = query.toLowerCase().split(/\s+/).filter((x) => x.length > 3);
  const hits = words.filter((x) => text.includes(x.slice(0, 5))).length;
  // чем выше в выдаче и чем больше совпадений с запросом — тем лучше
  return hits * 3 + (20 - page.index) / 10 + (Math.min(w, 2400) / 2400);
}

const ids = only.length ? only : Object.keys(queries);
let ok = 0, miss = [];
for (const id of ids) {
  if (!only.length && result[id]) continue;
  const query = queries[id];
  if (!query) continue;
  try {
    // Поиск Commons требует совпадения всех слов: если по полному запросу пусто — упрощаем (2 слова, затем 1).
    const words = query.split(/\s+/);
    const variants = [query, words.slice(0, 2).join(" "), words[0]].filter((v, i, a) => v && a.indexOf(v) === i);
    let best = null;
    for (const v of variants) {
      const pages = await search(v);
      best = pages.map((p) => ({ p, s: score(p, query) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s)[0];
      if (best) break;
      await sleep(1200);
    }
    if (!best) { miss.push(id); delete result[id]; continue; }
    const info = best.p.imageinfo[0];
    result[id] = {
      url: info.thumburl.replace(/\?.*$/, ""),
      author: strip(info.extmetadata?.Artist?.value).slice(0, 80) || "Wikimedia Commons",
      license: strip(info.extmetadata?.LicenseShortName?.value) || "свободная лицензия",
      page: info.descriptionurl,
      title: best.p.title.replace(/^File:/, ""),
      query,
    };
    ok++;
  } catch (e) { miss.push(`${id} (${e.message})`); }
  await sleep(1200);
  writeFileSync(OUT, JSON.stringify(result, null, 1));
}
writeFileSync(OUT, JSON.stringify(result, null, 1));
console.log(`найдено ${ok}, без фото: ${miss.length}`, miss.join(", "));
