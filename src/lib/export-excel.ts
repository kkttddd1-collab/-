import { dayTitle } from "@/components/menu/dish-card";
import type { buildExportData } from "./export-data";

type Data = ReturnType<typeof buildExportData>;

/** Скачивает Excel: лист «Список покупок» и лист «Меню». ExcelJS подгружается только по клику. */
export async function downloadExcel(data: Data, note: string) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();

  const ws = wb.addWorksheet("Список покупок", { views: [{ state: "frozen", ySplit: 3 }] });
  ws.columns = [
    { header: "Раздел", key: "category", width: 24 },
    { header: "Продукт", key: "name", width: 38 },
    { header: "Нужно", key: "qty", width: 14 },
    { header: "Что купить", key: "pack", width: 26 },
    { header: "Магазин", key: "store", width: 16 },
    { header: "Цена, ₽", key: "price", width: 12 },
    { header: "Куплено", key: "bought", width: 10 },
  ];
  ws.spliceRows(1, 0, [note], []);
  ws.mergeCells("A1:G1");
  ws.getCell("A1").font = { italic: true, color: { argb: "FF8A5A00" } };
  const head = ws.getRow(3);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F8A4C" } };
  for (const r of data.rows) ws.addRow({ ...r, bought: r.bought ? "✓" : "☐" });
  ws.getColumn("price").numFmt = '#,##0.00 "₽"';
  const total = ws.addRow({ name: "ИТОГО", price: data.totals.grandTotal });
  total.font = { bold: true };

  const wm = wb.addWorksheet("Меню");
  wm.columns = [
    { header: "День", key: "day", width: 22 },
    { header: "Приём пищи", key: "meal", width: 14 },
    { header: "Блюдо", key: "name", width: 44 },
    { header: "Порций", key: "servings", width: 9 },
    { header: "Ккал", key: "kcal", width: 9 },
    { header: "Время, мин", key: "timeMin", width: 12 },
    { header: "≈ Стоимость, ₽", key: "cost", width: 16 },
  ];
  wm.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  wm.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F8A4C" } };
  for (const m of data.menu) wm.addRow({ ...m, day: `День ${m.day + 1} — ${dayTitle(m.day).short}` });

  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `spisok-pokupok-${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
