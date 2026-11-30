"use client";

import { Download, FileSpreadsheet } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select } from "@/components/ui/primitives";
import { CSV_TEMPLATE, matchPrices, parseCsv, toStorePrices, type ImportResult, type Row } from "@/domain/price-import";
import type { CatalogIndex } from "@/domain/pricing";
import { useApp } from "@/store/app-store";

async function readFile(file: File): Promise<Row[]> {
  if (/\.xlsx$/i.test(file.name)) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.worksheets[0];
    const rows: Row[] = [];
    ws?.eachRow((r) => {
      const vals = (r.values as unknown[]).slice(1).map((v) => {
        if (v == null) return "";
        if (typeof v === "object" && "result" in (v as object)) return String((v as { result: unknown }).result ?? "");
        if (typeof v === "object" && "text" in (v as object)) return String((v as { text: unknown }).text ?? "");
        return String(v);
      });
      if (vals.some((x) => x.trim())) rows.push(vals.map((x) => x.trim()));
    });
    return rows;
  }
  return parseCsv(await file.text());
}

/** Загрузка прайс-листа (CSV / Excel): цены попадают в выбранный магазин как «вручную» с датой. */
export function PriceImportDialog({ index, open, onOpenChange }: { index: CatalogIndex; open: boolean; onOpenChange: (o: boolean) => void }) {
  const setPrices = useApp((s) => s.setPrices);
  const [storeId, setStoreId] = React.useState(index.catalog.stores[0]?.id ?? "");
  const [result, setResult] = React.useState<ImportResult | null>(null);
  const [busy, setBusy] = React.useState(false);
  const ok = result?.rows.filter((r) => r.prices.length) ?? [];

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 3_000_000) return void toast.error("Файл слишком большой (максимум 3 МБ)");
    setBusy(true);
    try {
      const rows = await readFile(f);
      if (rows.length < 2) throw new Error("пусто");
      setResult(matchPrices(rows.slice(0, 5000), [...index.products.values()], (id) => index.packages(id)));
    } catch {
      toast.error("Не удалось прочитать файл. Подойдёт CSV или Excel (.xlsx) со столбцами «Название» и «Цена».");
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob(["﻿" + CSV_TEMPLATE], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "shablon-cen.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const apply = () => {
    const prices = toStorePrices(ok, storeId, new Date().toISOString().slice(0, 10));
    setPrices(prices);
    toast.success(`Обновлено цен: ${prices.length}`);
    setResult(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Загрузить цены из файла" description="CSV или Excel: название, цена и (желательно) вес/объём упаковки.">
      <div className="space-y-3 overflow-y-auto px-5 pb-5">
        <Select aria-label="Магазин" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
          {index.catalog.stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <label className="cursor-pointer">
              <FileSpreadsheet /> {busy ? "Читаю…" : "Выбрать файл"}
              <input type="file" accept=".csv,.txt,.xlsx" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
          </Button>
          <Button variant="ghost" onClick={download}>
            <Download /> Шаблон
          </Button>
        </div>
        {result && (
          <>
            <p className="text-sm">
              Распознано: <b>{ok.length}</b> из {result.rows.length}
              {result.skipped > 0 && ` · пропущено строк: ${result.skipped}`}
            </p>
            <ul className="max-h-64 divide-y overflow-y-auto rounded-xl border text-sm">
              {result.rows.map((r, i) => (
                <li key={i} className="px-3 py-2">
                  <div className="flex justify-between gap-2">
                    <span className="truncate">{r.rawName}</span>
                    <span className="tabular shrink-0">{r.price} ₽</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {r.productName ? `→ ${r.productName}${r.prices.length ? ` · ${r.prices.map((p) => `${p.label}: ${p.price} ₽`).join(", ")}` : ""}` : "не нашли такой продукт — пропустим"}
                    {r.note && <span className="text-warning"> · {r.note}</span>}
                  </div>
                </li>
              ))}
            </ul>
            <Button className="w-full" onClick={apply} disabled={!ok.length}>
              Применить ({ok.length})
            </Button>
          </>
        )}
      </div>
      </DialogContent>
    </Dialog>
  );
}
