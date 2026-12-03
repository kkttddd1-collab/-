"use client";

import { Camera, Download, FileSpreadsheet } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/primitives";
import { buildRow, CSV_TEMPLATE, matchPrices, parseCsv, toStorePrices, type ImportResult, type Row } from "@/domain/price-import";
import { fuzzyProduct, parseReceipt, receiptRows } from "@/domain/receipt-parse";
import { readReceiptText } from "@/lib/receipt-ocr";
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
  const [receipt, setReceipt] = React.useState<{ progress: number } | null>(null);
  const [receiptDate, setReceiptDate] = React.useState<string | undefined>();
  const products = React.useMemo(() => [...index.products.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")), [index]);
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

  const onReceipt = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 15_000_000) return void toast.error("Фото слишком большое (максимум 15 МБ)");
    setReceipt({ progress: 0 });
    try {
      const text = await readReceiptText(f, (p) => setReceipt({ progress: p }));
      const parsed = parseReceipt(text);
      if (!parsed.items.length) {
        toast.error("Не нашёл товары на чеке. Сфотографируйте чек ровно, при хорошем свете, чтобы он занимал весь кадр.");
        return;
      }
      const res = matchPrices(receiptRows(parsed), [...index.products.values()], (id) => index.packages(id));
      // отмечаем строки, цены которых распознаны неуверенно
      const unsure = new Set(parsed.items.filter((i) => i.uncertain).map((i) => i.name));
      const all = [...index.products.values()];
      res.rows = res.rows.map((r) => {
        // название с опечатками распознавания — ищем похожий продукт
        const guess = r.productId ? null : fuzzyProduct(r.rawName, all);
        const row = guess ? buildRow(guess, r.rawName, r.price, r.sizeText ?? "", (id) => index.packages(id)) : r;
        return { ...row, uncertain: unsure.has(r.rawName) || undefined };
      });
      setResult(res);
      setReceiptDate(parsed.date);
      if (parsed.storeId && index.catalog.stores.some((s) => s.id === parsed.storeId)) setStoreId(parsed.storeId);
    } catch {
      toast.error("Не удалось распознать чек. Попробуйте сфотографировать ещё раз.");
    } finally {
      setReceipt(null);
    }
  };

  const editRow = (i: number, patch: { price?: number; productId?: string }) =>
    setResult((cur) => {
      if (!cur) return cur;
      const rows = cur.rows.map((r, k) => {
        if (k !== i) return r;
        const price = patch.price ?? r.price;
        const product = index.products.get(patch.productId ?? r.productId ?? "");
        if (!product) return { ...r, price };
        return { ...buildRow(product, r.rawName, price, r.sizeText ?? "", (id) => index.packages(id)), uncertain: patch.price !== undefined ? undefined : r.uncertain };
      });
      return { ...cur, rows };
    });

  const download = () => {
    const url = URL.createObjectURL(new Blob(["﻿" + CSV_TEMPLATE], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "shablon-cen.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const apply = () => {
    const prices = toStorePrices(ok, storeId, receiptDate ?? new Date().toISOString().slice(0, 10));
    setPrices(prices);
    toast.success(`Обновлено цен: ${prices.length}`);
    setResult(null);
    setReceiptDate(undefined);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Загрузить цены" description="Фото чека или файл CSV / Excel: название, цена и (желательно) вес/объём упаковки.">
      <div className="space-y-3 overflow-y-auto px-5 pb-5">
        <Select aria-label="Магазин" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
          {index.catalog.stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <label className="cursor-pointer">
              <Camera /> {receipt ? `Читаю чек… ${Math.round(receipt.progress * 100)}%` : "Сфотографировать чек"}
              <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={!!receipt} onChange={(e) => { void onReceipt(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </Button>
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
              {receiptDate && ` · чек от ${receiptDate.split("-").reverse().join(".")}`}
            </p>
            {receiptDate && <p className="text-xs text-muted-foreground">Записываются обычные цены (до скидки). Проверьте цены и продукты, при необходимости поправьте.</p>}
            <ul className="max-h-80 divide-y overflow-y-auto rounded-xl border text-sm">
              {result.rows.map((r, i) => (
                <li key={`${r.rawName}_${r.price}_${i}`} className="space-y-1.5 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 truncate">{r.rawName}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      <Input
                        aria-label={`Цена: ${r.rawName}`}
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        className={`h-8 w-24 px-2 text-right tabular ${r.uncertain ? "border-warning" : ""}`}
                        defaultValue={r.price}
                        onBlur={(e) => {
                          const v = Number(e.target.value.replace(",", "."));
                          if (v > 0 && v !== r.price) editRow(i, { price: v });
                        }}
                      />
                      <span className="text-xs text-muted-foreground">₽</span>
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {r.productName ? `→ ${r.productName}${r.prices.length ? ` · ${r.prices.map((p) => `${p.label}: ${p.price} ₽`).join(", ")}` : ""}` : "не нашли такой продукт — пропустим, либо выберите ниже"}
                    {r.note && <span className="text-warning"> · {r.note}</span>}
                    {r.uncertain && <span className="text-warning"> · цена распознана неуверенно, проверьте</span>}
                  </div>
                  <Select aria-label={`Продукт: ${r.rawName}`} className="h-8 text-xs" value={r.productId ?? ""} onChange={(e) => e.target.value && editRow(i, { productId: e.target.value })}>
                    <option value="">{r.productId ? "Другой продукт…" : "Выбрать продукт…"}</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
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
