#!/usr/bin/env python3
"""Полное обновление цен всех городов: сбор (fetch.py) → пересчёт на наши упаковки (build_ts.py) → src/data/city-prices/*.ts.

Запуск вручную или раз в неделю из GitHub Actions (.github/workflows/update-prices.yml):
    python3 scripts/shopoclick/update_all.py [--cities vrn,msk] [--shards 2]
К каждому адресу сайта (городу) идёт не больше одного запроса в секунду; одновременно собираются до --parallel городов, страницы кэшируются в /tmp/shopoclick-cache/<город>.
Если по городу не удалось собрать достаточно данных, его файл не перезаписывается (остаются прошлые цены).
"""
import argparse, json, os, subprocess, sys, threading
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
ap = argparse.ArgumentParser()
ap.add_argument("--cities", default="", help="через запятую; по умолчанию все из src/data/cities.json")
ap.add_argument("--shards", type=int, default=2)
ap.add_argument("--parallel", type=int, default=2, help="сколько городов собирать одновременно")
ap.add_argument("--out", default="/tmp/shopoclick-cache/out")
args = ap.parse_args()
os.makedirs(args.out, exist_ok=True)
cities = [c["id"] for c in json.load(open(os.path.join(ROOT, "src/data/cities.json"), encoding="utf-8"))]
if args.cities:
    cities = [c for c in args.cities.split(",") if c in cities]

# фасовки каталога выгружаем один раз
pj = os.path.join(args.out, "packages.json")
open(pj, "w", encoding="utf-8").write(subprocess.run(["npx", "tsx", os.path.join(HERE, "dump-packages.ts")], capture_output=True, text=True, check=True, cwd=ROOT).stdout)
os.environ["PACKAGES_JSON"] = pj

ok, failed = [], []
build_lock = threading.Lock()


def run_city(city: str):
    print(f"=== {city} ===", flush=True)
    procs = []
    for i in range(args.shards):
        out = os.path.join(args.out, f"{city}-{i}.json")
        if os.path.exists(out):
            os.remove(out)
        procs.append((out, subprocess.Popen([sys.executable, os.path.join(HERE, "fetch.py"), "--city", city, "--shard", f"{i}/{args.shards}", "--out", out], cwd=ROOT)))
    products, fetched = {}, None
    good = True
    for out, pr in procs:
        pr.wait()
        if pr.returncode != 0 or not os.path.exists(out):
            good = False
            continue
        d = json.load(open(out))
        products.update(d["products"])
        fetched = d["fetchedAt"]
    if not (good and products):
        failed.append(city)
        return
    merged = os.path.join(args.out, f"{city}.json")
    json.dump({"fetchedAt": fetched, "products": products}, open(merged, "w"), ensure_ascii=False)
    with build_lock:  # файлы городов и общий индекс пишутся по одному
        r = subprocess.run([sys.executable, os.path.join(HERE, "build_ts.py"), "--city", city, merged], cwd=ROOT)
    (ok if r.returncode == 0 else failed).append(city)


with ThreadPoolExecutor(max_workers=max(1, args.parallel)) as pool:
    list(pool.map(run_city, cities))
print("готово:", ok, "не обновлены:", failed, flush=True)
# индекс файлов и даты (даже если часть городов не обновилась)
subprocess.run([sys.executable, os.path.join(HERE, "build_ts.py"), "--index"], cwd=ROOT, check=True)
