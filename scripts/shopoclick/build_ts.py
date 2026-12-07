#!/usr/bin/env python3
"""Из out.json (fetch.py) делает src/data/shopoclick-prices.ts: цены наших упаковок по магазинам.

Как считается цена продукта в магазине:
  • на каждой странице товара цены магазинов делятся на медиану этой страницы — так убирается влияние бренда;
  • берётся медиана этих отношений по страницам (индекс магазина) и умножается на типичную цену продукта
    (медиана по страницам) — получается цена «обычного» товара в этом магазине за кг/л/шт;
  • цена упаковки = цена за единицу × размер упаковки; для весовых — цена за кг;
  • цены, отличающиеся от нашей базовой цены больше чем в 3 раза (в обе стороны), отбрасываются.
Запуск: python3 scripts/shopoclick/build_ts.py out.json [--min-products 25]
"""
import json, os, statistics, subprocess, sys, collections

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
# название магазина на сайте → (ключ, приоритет: меньше — важнее); «Магнит Моя цена» (формат-дискаунтер) не берём
STORE_MAP = {
    "Пятерочка": ("pyaterochka", 0), "Магнит": ("magnit", 0), "Магнит Семейный Экспресс": ("magnit", 1), "Чижик": ("chizhik", 0),
    "Лента": ("lenta", 0), "Супер Лента": ("lenta", 1), "Перекресток": ("perekrestok", 0), "Ашан": ("ashan", 0), "Метро": ("metro", 0),
    "Окей": ("okey", 0), "Победа": ("pobeda", 0), "Бристоль": ("bristol", 0),
}
args = [a for a in sys.argv[1:] if not a.startswith("--")]
src = args[0]
min_products = int(sys.argv[sys.argv.index("--min-products") + 1]) if "--min-products" in sys.argv else 25
data = json.load(open(src))
packs = {p["id"]: p for p in json.loads(subprocess.run(["npx", "tsx", os.path.join(os.path.dirname(__file__), "dump-packages.ts")], capture_output=True, text=True, check=True, cwd=ROOT).stdout)}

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
ALWAYS = {"pyaterochka", "magnit", "chizhik"}  # основные магазины приложения остаются, даже если реальных цен мало
keep = {s for s, n in prodcount.items() if n >= min_products or s in ALWAYS}
base = {k["id"]: k["basePrice"] for p in packs.values() for k in p["packages"]}
factors = {}
for s in keep:
    r = [pr / base[pk] for st, pk, pr, _ in rows if st == s]
    factors[s] = round(statistics.median(r), 2)
print("магазины в файле:", sorted(keep), "коэффициент к базовым ценам:", factors, file=sys.stderr)
date = max(dates, key=lambda d: d.split(".")[::-1]) if dates else data["fetchedAt"]
iso = "-".join(date.split(".")[::-1])
out = [
    'import type { StorePrice } from "@/domain/types";',
    "",
    "/**",
    f" * Цены магазинов Воронежа с сайта vrn.shopoclick.ru на {date}. Автоматически собрано скриптом scripts/shopoclick (fetch.py + build_ts.py), вручную не править.",
    " * Сайт показывает обычные цены без акций; для каждой сети берётся один магазин города, поэтому в вашем магазине цена может отличаться.",
    " * Цена продукта — «типичный» товар категории (медиана по нескольким брендам), пересчитанный на нашу упаковку; у весовых товаров — цена за 1 кг.",
    " * Запись: [магазин, упаковка нашего каталога, цена ₽].",
    " */",
    'import { SHOPOCLICK_PRICES_DATE } from "./shopoclick-meta";',
    "",
    "export { SHOPOCLICK_PRICES_DATE };",
    "",
    "type E = [store: string, pkg: string, price: number];",
    "",
    "const E: E[] = [",
]
for s in sorted(keep):
    out.append(f"  // {s}")
    for st, pk, pr, _ in sorted(r for r in rows if r[0] == s):
        out.append(f'  ["{st}", "{pk}", {pr}],')
out += [
    "];",
    "",
    "export const SHOPOCLICK_PRICES: StorePrice[] = E.map(([storeId, packageId, price]) => ({ storeId, packageId, price, source: \"catalog\" as const, updatedAt: SHOPOCLICK_PRICES_DATE }));",
    "",
    "/** Коэффициент цен магазина к базовым ценам каталога (для демо-цен продуктов, которых нет на сайте). */",
    "export const SHOPOCLICK_FACTORS: Record<string, number> = " + json.dumps(factors, sort_keys=True) + ";",
    "",
]
open(os.path.join(ROOT, "src/data/shopoclick-prices.ts"), "w", encoding="utf-8").write("\n".join(out))
# дата отдельным маленьким файлом: её показывает интерфейс, не загружая весь список цен в браузер
open(os.path.join(ROOT, "src/data/shopoclick-meta.ts"), "w", encoding="utf-8").write(
    "// Создаётся скриптом scripts/shopoclick/build_ts.py вместе с shopoclick-prices.ts.\n"
    f'/** Дата цен с vrn.shopoclick.ru (ГГГГ-ММ-ДД). */\nexport const SHOPOCLICK_PRICES_DATE = "{iso}";\n'
)
print("записано src/data/shopoclick-prices.ts", len(rows), "цен", file=sys.stderr)
