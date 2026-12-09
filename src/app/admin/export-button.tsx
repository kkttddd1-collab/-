"use client";

import { Download, Loader2 } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";

type Item = { table: string; count: number; page: number };

async function getJson(url: string): Promise<unknown> {
  let last = "";
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (r.ok) return await r.json();
      last = `${r.status}`;
    } catch (e) {
      last = e instanceof Error ? e.message : "сеть";
    }
    await new Promise((res) => setTimeout(res, 800 * (i + 1)));
  }
  throw new Error(`Не удалось получить данные (${last})`);
}

/** ВРЕМЕННО: скачивает всю базу одним файлом для переноса на другой сервер. В файле личные данные и хэши паролей. */
export function ExportButton() {
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState("");
  const run = async () => {
    setBusy(true);
    setMsg("Готовлю список таблиц…");
    try {
      const { tables } = (await getJson("/api/admin/export?list=1")) as { tables: Item[] };
      const out: Record<string, unknown[]> = {};
      for (const t of tables) {
        const rows: unknown[] = [];
        for (let off = 0; off < t.count; off += t.page) {
          setMsg(`${t.table}: ${Math.min(off, t.count)} из ${t.count}`);
          const j = (await getJson(`/api/admin/export?table=${encodeURIComponent(t.table)}&offset=${off}&limit=${t.page}`)) as { rows: unknown[] };
          rows.push(...j.rows);
        }
        if (rows.length !== t.count) throw new Error(`${t.table}: получено ${rows.length}, ожидалось ${t.count}. Данные менялись во время выгрузки, повторите.`);
        out[t.table] = rows;
      }
      const blob = new Blob([JSON.stringify({ version: 1, createdAt: new Date().toISOString(), tables: out })], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "samobranka-dump.json";
      a.click();
      setMsg(`Готово: ${tables.length} таблиц, ${tables.reduce((s, t) => s + t.count, 0)} строк. Файл samobranka-dump.json в папке «Загрузки».`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Не удалось выгрузить");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-2">
      <Button size="sm" variant="outline" disabled={busy} onClick={run}>
        {busy ? <Loader2 className="animate-spin" /> : <Download />} Скачать выгрузку базы (для переноса)
      </Button>
      <p className="mt-1.5 text-xs text-muted-foreground">В файле личные данные и хэши паролей. После переноса удалите его.</p>
      {msg && <p className="mt-1 text-sm">{msg}</p>}
    </div>
  );
}
