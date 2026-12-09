import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/geo/route";
import { buildGeoDb, findCity, parseIp } from "@/server/geoip";

// Формат DB-IP City Lite: «начало, конец, континент, страна, регион, город, широта, долгота», значения в кавычках.
const CSV = [
  '"5.101.0.0","5.101.255.255","EU","RU","Voronezh Oblast","Voronezh","51.67","39.18"',
  '"5.102.0.0","5.102.0.255","EU","RU","Moscow","Moscow","55.75","37.61"',
  '"5.103.0.0","5.103.0.255","EU","UA","Kyiv","Kyiv","50.45","30.52"',
  '"5.104.0.0","5.104.0.255","EU","RU","Some Oblast","","55.0","37.0"',
  '"2a00:1370::","2a00:1370:ffff:ffff:ffff:ffff:ffff:ffff","EU","RU","Saint Petersburg","Saint Petersburg","59.9","30.3"',
].join("\n");

describe("База «город по IP»", () => {
  const db = buildGeoDb(CSV);

  it("разбирает IPv4 и IPv6, остальное отбрасывает", () => {
    expect(parseIp("1.2.3.4")).toEqual({ v: 4, n: 16909060 });
    expect(parseIp("::ffff:1.2.3.4")).toEqual({ v: 4, n: 16909060 });
    expect(parseIp("2a00:1370::1")?.v).toBe(6);
    for (const bad of ["", "unknown", "300.1.1.1", "1.2.3", "1::2::3", "zz::1", "1:2:3:4:5:6:7:8:9"]) expect(parseIp(bad)).toBeNull();
  });

  it("находит город по адресу, включая края диапазона", () => {
    expect(findCity(db, "5.101.0.0")).toBe("voronezh");
    expect(findCity(db, "5.101.200.7")).toBe("voronezh");
    expect(findCity(db, "5.101.255.255")).toBe("voronezh");
    expect(findCity(db, "5.102.0.100")).toBe("moscow");
    expect(findCity(db, "2a00:1370:1234::5")).toBe("saint petersburg");
    expect(findCity(db, "::ffff:5.102.0.9")).toBe("moscow");
  });

  it("не находит чужие страны, адреса вне диапазонов и диапазоны без города", () => {
    expect(findCity(db, "5.103.0.5")).toBeNull();
    expect(findCity(db, "5.104.0.5")).toBeNull();
    expect(findCity(db, "5.101.256.1")).toBeNull();
    expect(findCity(db, "8.8.8.8")).toBeNull();
    expect(findCity(db, "2001:db8::1")).toBeNull();
    expect(findCity(db, "unknown")).toBeNull();
  });
});

describe("/api/geo: определение по адресу из заголовка Caddy", () => {
  const old = process.env.GEOIP_FILE;
  afterEach(() => {
    if (old === undefined) delete process.env.GEOIP_FILE;
    else process.env.GEOIP_FILE = old;
  });
  const ask = async (headers: Record<string, string>) => (await (await GET(new Request("http://x/api/geo", { headers }))).json()) as { cityId: string | null };

  it("берёт город из файла базы по x-real-ip; чужой адрес и «unknown» — null; заголовок хостинга главнее", async () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), "geo-")), "ru.csv");
    writeFileSync(file, CSV);
    process.env.GEOIP_FILE = file;
    expect((await ask({ "x-real-ip": "5.101.1.1" })).cityId).toBe("vrn");
    expect((await ask({ "x-real-ip": "5.102.0.7" })).cityId).toBe("msk");
    expect((await ask({ "x-real-ip": "2a00:1370::9" })).cityId).toBe("spb");
    expect((await ask({ "x-real-ip": "8.8.8.8" })).cityId).toBeNull();
    expect((await ask({})).cityId).toBeNull();
    expect((await ask({ "x-real-ip": "5.101.1.1", "x-vercel-ip-city": "Kazan" })).cityId).toBe("kazan");
  });

  it("нет файла базы — null, без ошибок", async () => {
    process.env.GEOIP_FILE = "/nonexistent/ru.csv";
    expect((await ask({ "x-real-ip": "5.101.1.1" })).cityId).toBeNull();
  });
});
