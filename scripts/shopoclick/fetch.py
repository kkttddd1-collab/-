#!/usr/bin/env python3
"""Сбор цен с shopoclick.ru (по одному городу за запуск) для каталога «Самобранки».

Что делает:
  1. читает sitemap сайта (robots.txt его разрешает) и подбирает страницы товаров по targets.py;
  2. открывает по до 6 подходящих страниц на продукт (не чаще 1 запроса в секунду, всё кэшируется на диск);
  3. из таблицы «магазин → цена» берёт обычные цены (без акций), считает цену за грамм/мл/штуку,
     сохраняет цену за кг/л/шт по каждому магазину (дальше build_ts.py усредняет бренды и пересчитывает на наши упаковки);
  4. пишет сырой результат в out.json (для проверки глазами).

Запуск:  python3 scripts/shopoclick/fetch.py --city vrn [--cache DIR] [--out out.json]
Потом:   python3 scripts/shopoclick/build_ts.py --city vrn out.json   → src/data/city-prices/vrn.ts
Города и адреса — в src/data/cities.json. Вся цепочка для всех городов — scripts/shopoclick/update_all.py.
"""
import argparse, fcntl, json, math, os, re, statistics, subprocess, sys, time, hashlib

sys.path.insert(0, os.path.dirname(__file__))
from targets import T  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
CITIES = {c["id"]: c for c in json.load(open(os.path.join(ROOT, "src/data/cities.json"), encoding="utf-8"))}
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
PER_PRODUCT = 6     # сколько подходящих страниц брать на продукт (чтобы у каждого магазина набралась цена)
MAX_TRIES = 14      # сколько кандидатов открывать, пока не наберётся PER_PRODUCT подходящих

ap = argparse.ArgumentParser()
ap.add_argument("--city", default="vrn", help="id города из src/data/cities.json")
ap.add_argument("--cache", default="", help="папка кэша страниц (по умолчанию /tmp/shopoclick-cache/<город>)")
ap.add_argument("--out", default="out.json")
ap.add_argument("--only", default="", help="через запятую: только эти продукты (для отладки)")
ap.add_argument("--shard", default="0/1", help="i/n: брать каждый n-й продукт (параллельные процессы делят одну паузу между запросами)")
args = ap.parse_args()
BASE = "https://" + CITIES[args.city]["host"]
args.cache = args.cache or f"/tmp/shopoclick-cache/{args.city}"
os.makedirs(args.cache, exist_ok=True)
# общая пауза на все процессы одного города: к каждому адресу сайта идёт не больше одного запроса в секунду
LOCK = f"/tmp/shopoclick-cache/.pace-{args.city}"
os.makedirs(os.path.dirname(LOCK), exist_ok=True)


def pace(min_gap: float = 1.1):
    """Общая для всех процессов пауза: между любыми двумя запросами к сайту проходит не меньше min_gap секунд."""
    with open(LOCK, "a+") as lk:
        fcntl.flock(lk, fcntl.LOCK_EX)
        lk.seek(0)
        try:
            last = float(lk.read() or 0)
        except ValueError:
            last = 0.0
        wait = min_gap - (time.time() - last)
        if wait > 0:
            time.sleep(wait)
        lk.seek(0)
        lk.truncate()
        lk.write(str(time.time()))
        lk.flush()


def load_packages():
    """Фасовки каталога (id, размер, базовая цена): из файла PACKAGES_JSON (его готовит update_all.py) или напрямую из исходников."""
    f = os.environ.get("PACKAGES_JSON")
    if f and os.path.exists(f):
        return json.load(open(f, encoding="utf-8"))
    return json.loads(subprocess.run(["npx", "tsx", os.path.join(os.path.dirname(__file__), "dump-packages.ts")], capture_output=True, text=True, check=True, cwd=ROOT).stdout)


def get(path: str) -> str | None:
    """Скачивает страницу (с кэшем, паузой ≥1 с между запросами и повторами при обрыве прокси)."""
    f = os.path.join(args.cache, hashlib.md5(path.encode()).hexdigest() + ".html")
    if os.path.exists(f) and os.path.getsize(f) > 0:
        return open(f, encoding="utf-8", errors="replace").read()
    # Качаем во временный файл и переносим целиком: процессы одного города делят кэш, и без этого второй процесс
    # читал недокачанную карту сайта (14.12.2026: в Москве 4863 страницы вместо 7368 — половина цен пропала).
    tmp = f"{f}.{os.getpid()}.part"
    for attempt in range(6):
        pace()
        r = subprocess.run(["curl", "-s", "-L", "--max-time", "60", "-A", UA, "-o", tmp, "-w", "%{http_code}", BASE + path], capture_output=True, text=True)
        if r.stdout.strip() == "200" and os.path.exists(tmp) and os.path.getsize(tmp) > 0:
            os.replace(tmp, f)
            return open(f, encoding="utf-8", errors="replace").read()
        time.sleep(2 + attempt * 2)
    if os.path.exists(tmp):
        os.remove(tmp)
    return None


def sitemap_paths() -> list[str]:
    idx = get("/sitemap.xml") or ""
    paths: list[str] = []
    for u in re.findall(r"<loc>([^<]+)</loc>", idx):
        x = get(u.replace(BASE, "")) or ""
        paths += [p.replace(BASE, "") for p in re.findall(r"<loc>([^<]+)</loc>", x)]
    return [p for p in paths if p.startswith("/items/produkty")]


def slug_size(path: str):
    """Размер из адреса: …-0-9-l → 900 мл, …-400-g → 400 г, …-10-sht → 10 шт; None — товар на вес."""
    m = re.search(r"-(\d+(?:-\d+)?)-(g|kg|l|ml|sht)$", path)
    if not m:
        return None
    n = float(m.group(1).replace("-", "."))
    return n * {"g": 1, "kg": 1000, "l": 1000, "ml": 1, "sht": 1}[m.group(2)]


def parse_page(html: str):
    """→ (дата, [{'shop', 'price', 'ppu', 'name'}])"""
    d = re.search(r"цены в магазинах [^<]*?\s*<span class=\"pp-date\">на (\d\d\.\d\d\.\d{4})", html)
    rows = []
    for tr in re.findall(r'<tr class="instock[^"]*"[^>]*>(.*?)</tr>', html, re.S):
        head = re.search(r'<tr class="instock[^"]*"([^>]*)>', "<tr class=\"instock\"" + "") if False else None
        shop = re.search(r'class="optionscol"[^>]*>(?:<a [^>]*>)?([^<]+)', tr)
        price = re.search(r'woocommerce-Price-amount amount"[^>]*>\s*([\d\s\xa0.,]+?)(?:&nbsp;|\xa0)', tr)
        name = re.search(r'class="vartable_item_link"[^>]*>([^<]+)', tr)
        if not (shop and price):
            continue
        p = float(re.sub(r"[\s\xa0]", "", price.group(1)).replace(",", "."))
        rows.append({"shop": shop.group(1).strip(), "price": p, "name": (name.group(1).strip() if name else "")})
    # цена за кг у весовых товаров: data-ppu перед строкой
    for m in re.finditer(r'<tr class="instock[^"]*"[^>]*data-ppu="([\d.]+)"[^>]*>(.*?)</tr>', html, re.S):
        shop = re.search(r'class="optionscol"[^>]*>(?:<a [^>]*>)?([^<]+)', m.group(2))
        if shop:
            for r in rows:
                if r["shop"] == shop.group(1).strip() and "ppu" not in r:
                    r["ppu"] = float(m.group(1))
                    break
    return (d.group(1) if d else None), rows


def main():
    packs = load_packages()
    prods = {p["id"]: p for p in packs}
    paths = sitemap_paths()
    print(f"[{args.city}] в sitemap {len(paths)} страниц продуктов", flush=True)
    result, report = {}, []
    only = set(filter(None, args.only.split(",")))
    si, sn = map(int, args.shard.split("/"))
    for n, (pid, (rx, ex, ok)) in enumerate(T.items()):
        if (only and pid not in only) or n % sn != si:
            continue
        prod = prods.get(pid)
        if not prod:
            continue
        ref = max((k["size"] for k in prod["packages"] if not k["loose"]), default=None)
        cands = [p for p in paths if re.search(rx, p) and not (ex and re.search(ex, p))]
        if ref:
            # страницы весовых товаров («картофель» без размера в адресе) дают цену за кг сразу — берём их первыми
            weighed = [p for p in cands if not slug_size(p)]
            cands = [p for p in cands if slug_size(p)]
            # мелкие фасовки дороже за кг: берём размеры рядом с нашей упаковкой (если таких мало — все)
            near = [p for p in cands if 0.6 * ref <= slug_size(p) <= 1.7 * ref]
            cands = near if len(near) >= 2 else cands
            cands.sort(key=lambda p: abs(math.log(slug_size(p) / ref)))
            cands = weighed + cands
        used = []
        for p in cands[:MAX_TRIES]:
            if len(used) >= PER_PRODUCT:
                break
            html = get(p)
            if not html:
                continue
            date, rows = parse_page(html)
            if ok:  # оставляем только строки, где название в магазине подходит (жирность, вид товара и т. п.)
                rows = [r for r in rows if re.search(ok, r["name"], re.I)]
            if not rows:
                continue
            size = slug_size(p)
            per = {}
            for r in rows:
                if "ppu" in r:
                    u = r["ppu"]  # ₽ за кг
                elif size:
                    u = r["price"] / size * (1000 if pid not in ("eggs",) and prod["unit"] != "pcs" else 1)  # ₽ за кг/л, у яиц — за шт
                else:
                    continue
                per.setdefault(r["shop"], []).append(u)
            if per:
                used.append({"path": p, "date": date, "size": size, "perUnit": {s: min(v) for s, v in per.items()}, "sample": rows[0]["name"] if rows else ""})
        result[pid] = {"unit": prod["unit"], "pages": used}
        report.append(f"{pid:18} кандидатов {len(cands):3}  использовано {len(used)}")
        print(report[-1], flush=True)
    json.dump({"fetchedAt": time.strftime("%Y-%m-%d"), "products": result}, open(args.out, "w"), ensure_ascii=False, indent=1)
    print("готово →", args.out)


main()
