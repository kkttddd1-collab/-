#!/usr/bin/env python3
"""Из out.json (fetch.py) делает src/data/city-prices/<город>.ts: цены наших упаковок по магазинам города.

Как считается цена продукта в магазине:
  • на каждой странице товара цены магазинов делятся на медиану этой страницы — так убирается влияние бренда;
  • берётся медиана этих отношений по страницам (индекс магазина) и умножается на типичную цену продукта
    (медиана по страницам) — получается цена «обычного» товара в этом магазине за кг/л/шт;
  • цена упаковки = цена за единицу × размер упаковки; для весовых — цена за кг;
  • цены, отличающиеся от нашей базовой цены больше чем в 3 раза (в обе стороны), отбрасываются.
Запуск: python3 scripts/shopoclick/build_ts.py --city vrn out.json [--min-products 25] [--force]
        python3 scripts/shopoclick/build_ts.py --index        (пересобрать index.ts и meta.ts по имеющимся файлам городов)
"""
import json, os, re, statistics, subprocess, sys, collections

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
# название магазина на сайте → (ключ, приоритет: меньше — важнее); «Магнит Моя цена» (формат-дискаунтер) не берём
STORE_MAP = {
    "Пятерочка": ("pyaterochka", 0), "Магнит": ("magnit", 0), "Магнит Семейный Экспресс": ("magnit", 1), "Магнит Семейный": ("magnit", 1), "Чижик": ("chizhik", 0),
    "Лента": ("lenta", 0), "Супер Лента": ("lenta", 1), "Перекресток": ("perekrestok", 0), "Ашан": ("ashan", 0), "Метро": ("metro", 0),
    "Окей": ("okey", 0), "Победа": ("pobeda", 0), "Бристоль": ("bristol", 0),
    "Ашан Супермаркет": ("ashan", 1), "Магнит Гипер": ("magnit", 2), "Перек Впрок": ("perekrestok", 2),
    "Дикси": ("dixy", 0), "Верный": ("verniy", 0), "Монетка": ("monetka", 0), "Глобус": ("globus", 0),
}
OUT_DIR = os.path.join(ROOT, "src/data/city-prices")
CITIES = {c["id"]: c for c in json.load(open(os.path.join(ROOT, "src/data/cities.json"), encoding="utf-8"))}


def write_index():
    """index.ts (все данные городов, только для сервера и сидирования) и meta.ts (даты и магазины — маленький, для интерфейса)."""
    ids, meta = [], {}
    for f in sorted(os.listdir(OUT_DIR)):
        m = re.match(r"^([a-z]+)\.ts$", f)
        if not m or m.group(1) in ("index", "meta", "types") or m.group(1) not in CITIES:
            continue
        ids.append(m.group(1))
        txt = open(os.path.join(OUT_DIR, f), encoding="utf-8").read()
        meta[m.group(1)] = (re.search(r'date: "([\d-]+)"', txt).group(1), json.loads(re.search(r"factors: (\{.*?\}),\n", txt).group(1)))
    order = [c for c in CITIES if c in ids]  # порядок как в cities.json
    head = "// Создаётся скриптом scripts/shopoclick/build_ts.py, вручную не править.\n"
    open(os.path.join(OUT_DIR, "index.ts"), "w", encoding="utf-8").write(
        head + 'import type { CityPriceData } from "./types";\n'
        + "".join(f'import {c} from "./{c}";\n' for c in order)
        + "\n/** Цены магазинов по городам (id города → данные). Подключается только на сервере и в seed. */\n"
        + "export const CITY_PRICE_DATA: Record<string, CityPriceData> = { " + ", ".join(order) + " };\n"
    )
    open(os.path.join(OUT_DIR, "meta.ts"), "w", encoding="utf-8").write(
        head
        + "/** Дата цен города (ГГГГ-ММ-ДД). Города без данных в приложении не показываются. */\n"
        + "export const CITY_PRICE_DATES: Record<string, string> = " + json.dumps({c: meta[c][0] for c in order}, ensure_ascii=False) + ";\n\n"
        + "/** Магазины, у которых в городе есть реальные цены. */\n"
        + "export const CITY_STORE_IDS: Record<string, string[]> = " + json.dumps({c: sorted(meta[c][1]) for c in order}, ensure_ascii=False) + ";\n"
    )
    print("индекс:", order, file=sys.stderr)


if "--index" in sys.argv:
    write_index()
    sys.exit(0)

city = sys.argv[sys.argv.index("--city") + 1]
args = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith("--") and sys.argv[i - 1] not in ("--city", "--min-products")]
src = args[0]
min_products = int(sys.argv[sys.argv.index("--min-products") + 1]) if "--min-products" in sys.argv else 25
data = json.load(open(src))
_pj = os.environ.get("PACKAGES_JSON")
packs = {p["id"]: p for p in (json.load(open(_pj, encoding="utf-8")) if _pj and os.path.exists(_pj) else json.loads(subprocess.run(["npx", "tsx", os.path.join(os.path.dirname(__file__), "dump-packages.ts")], capture_output=True, text=True, check=True, cwd=ROOT).stdout))}

unknown = collections.Counter()
rows = []          # (store, package_id, price, product_id)
dropped = []
dates = []
for pid, v in data["products"].items():
    prod = packs[pid]
    pages = []
    for pg in v["pages"]:
        if pg.get("date"):
            dates.append(pg["date"])
        best = {}
        for raw, u in pg["perUnit"].items():
            if raw not in STORE_MAP:
                unknown[raw] += 1
                continue
            key, pr = STORE_MAP[raw]
            if key not in best or pr < best[key][0]:
                best[key] = (pr, u)
        pages.append({k: u for k, (_, u) in best.items()})
    pages = [p for p in pages if p]
    if not pages:
        continue
    medians = [statistics.median(p.values()) for p in pages if len(p) >= 3]
    typical = statistics.median(medians) if medians else statistics.median([x for p in pages for x in p.values()])
    stores = {s for p in pages for s in p}
    for s in stores:
        rel = [p[s] / statistics.median(p.values()) for p in pages if s in p and len(p) >= 3]
        unit_price = typical * statistics.median(rel) if rel else statistics.median([p[s] for p in pages if s in p])
        for k in prod["packages"]:
            if k["loose"]:
                price = unit_price                       # ₽ за кг (у весовых) — цена «на развес»
            elif prod["unit"] == "pcs":
                price = unit_price * k["size"]           # ₽ за шт × штук в упаковке
            else:
                price = unit_price * k["size"] / 1000    # ₽ за кг/л × размер в г/мл
            ratio = price / k["basePrice"]
            if not (1 / 3 <= ratio <= 3):
                dropped.append(f"{s:12} {k['id']:22} {price:8.1f} vs базовая {k['basePrice']}")
                continue
            rows.append((s, k["id"], round(price) if price >= 30 else round(price, 1), pid))

count = collections.Counter(s for s, _, _, _ in rows)
print("цен по магазинам (упаковок):", dict(count.most_common()), file=sys.stderr)
prodcount = {s: len({p for st, _, _, p in rows if st == s}) for s in count}
print("продуктов по магазинам:", prodcount, file=sys.stderr)
print("не сопоставлены названия магазинов:", dict(unknown.most_common()), file=sys.stderr)
print(f"отброшено выбросов: {len(dropped)}", file=sys.stderr)
for d in dropped[:40]:
    print("  ", d, file=sys.stderr)
ALWAYS = {"pyaterochka", "magnit", "chizhik"}  # основные сети остаются и при небольшом числе реальных цен (порог ниже)
keep = {s for s, n in prodcount.items() if n >= min_products or (s in ALWAYS and n >= 8)}
if len(keep) < 2 or len({p for _, _, _, p in rows}) < 30:
    print(f"[{city}] слишком мало данных ({len(keep)} магазинов, {len({p for _, _, _, p in rows})} продуктов) — файл не обновлён", file=sys.stderr)
    sys.exit(2)
base = {k["id"]: k["basePrice"] for p in packs.values() for k in p["packages"]}
factors = {}
for s in keep:
    r = [pr / base[pk] for st, pk, pr, _ in rows if st == s]
    factors[s] = round(statistics.median(r), 2)
print("магазины в файле:", sorted(keep), "коэффициент к базовым ценам:", factors, file=sys.stderr)
# защита от плохих данных: если новые цены резко отличаются от прошлых (сломалась вёрстка сайта, не загрузилась часть страниц),
# старый файл остаётся. Чтобы всё равно записать — ключ --force.
prev_path = os.path.join(OUT_DIR, f"{city}.ts")
if os.path.exists(prev_path) and "--force" not in sys.argv:
    prev = {(a, b): float(c) for a, b, c in re.findall(r'\["(\w+)", "(\w+)", ([\d.]+)\]', open(prev_path, encoding="utf-8").read())}
    new = {(st, pk): pr for st, pk, pr, _ in rows if st in keep}
    common = [k for k in new if k in prev]
    ratio = statistics.median(new[k] / prev[k] for k in common) if common else 1
    if prev and (len(new) < 0.7 * len(prev) or not (0.7 <= ratio <= 1.4)):
        print(f"[{city}] новые цены резко отличаются от прошлых (было {len(prev)}, стало {len(new)}, медиана изменения ×{ratio:.2f}) — файл не обновлён (--force — записать всё равно)", file=sys.stderr)
        sys.exit(3)

date = max(dates, key=lambda d: d.split(".")[::-1]) if dates else data["fetchedAt"]
iso = "-".join(date.split(".")[::-1]) if "." in date else date
out = [
    'import type { CityPriceData } from "./types";',
    "",
    "/**",
    f" * Цены магазинов города «{CITIES[city]['name']}» с сайта {CITIES[city]['host']} на {iso}. Собрано скриптом scripts/shopoclick (fetch.py + build_ts.py), вручную не править.",
    " * Сайт показывает обычные цены без акций; для каждой сети берётся один магазин города, поэтому в вашем магазине цена может отличаться.",
    " * Цена продукта — «типичный» товар категории (медиана по нескольким брендам), пересчитанный на нашу упаковку; у весовых товаров — цена за 1 кг.",
    " * prices: [магазин, упаковка нашего каталога, цена ₽]; factors: уровень цен магазина к базовым ценам каталога (для демо-цен продуктов, которых нет на сайте).",
    " */",
    "const data: CityPriceData = {",
    f'  date: "{iso}",',
    "  factors: " + json.dumps(factors, sort_keys=True) + ",",
    "  prices: [",
]
for s in sorted(keep):
    out.append(f"    // {s}")
    for st, pk, pr, _ in sorted(r for r in rows if r[0] == s):
        out.append(f'    ["{st}", "{pk}", {pr}],')
out += ["  ],", "};", "", "export default data;", ""]
os.makedirs(OUT_DIR, exist_ok=True)
open(os.path.join(OUT_DIR, f"{city}.ts"), "w", encoding="utf-8").write("\n".join(out))
write_index()
print(f"записано src/data/city-prices/{city}.ts:", sum(1 for r in rows if r[0] in keep), "цен", file=sys.stderr)
