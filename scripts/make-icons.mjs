// Пересобирает все значки приложения из рисунка в scripts/brand/art.mjs.
// Запуск: `node scripts/make-icons.mjs`. Нужен пакет sharp: он ставится вместе с Next.js (npm install).
//
// Что получается:
//   src/app/icon.png            512×512  значок сайта
//   src/app/apple-icon.png      180×180  значок «На экран Домой» на iPhone
//   src/app/favicon.ico         16/32/48 вкладка браузера (упрощённый рисунок)
//   public/icon-192.png, icon-512.png    установка на Android (purpose "any")
//   public/icon-512-maskable.png         то же для масок Android (purpose "maskable")
//   public/brand/mark.svg, mark-mini.svg знак для шапки сайта
// Все PNG сплошные, без прозрачности: iOS сам скругляет углы.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { COLORS, fullSvg, maskableSvg, miniSvg } from "./brand/art.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = (...p) => path.join(root, ...p);

const png = (svg, size) =>
  sharp(Buffer.from(svg), { density: 384 }).resize(size, size, { fit: "fill" }).flatten({ background: COLORS.cream }).png({ compressionLevel: 9 }).toBuffer();

/** Файл .ico с несколькими PNG внутри (поддерживается всеми современными браузерами). */
function ico(images) {
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  const dir = Buffer.alloc(16 * images.length);
  let offset = 6 + dir.length;
  images.forEach(({ size, data }, i) => {
    dir.writeUInt8(size >= 256 ? 0 : size, i * 16);
    dir.writeUInt8(size >= 256 ? 0 : size, i * 16 + 1);
    dir.writeUInt8(0, i * 16 + 2); dir.writeUInt8(0, i * 16 + 3);
    dir.writeUInt16LE(1, i * 16 + 4); dir.writeUInt16LE(32, i * 16 + 6);
    dir.writeUInt32LE(data.length, i * 16 + 8); dir.writeUInt32LE(offset, i * 16 + 12);
    offset += data.length;
  });
  return Buffer.concat([head, dir, ...images.map((i) => i.data)]);
}

const full = fullSvg(), mini = miniSvg(), maskable = maskableSvg();

await mkdir(out("public", "brand"), { recursive: true });
await writeFile(out("public", "brand", "mark.svg"), full);
await writeFile(out("public", "brand", "mark-mini.svg"), mini);

await writeFile(out("src", "app", "icon.png"), await png(full, 512));
await writeFile(out("src", "app", "apple-icon.png"), await png(full, 180));
await writeFile(out("public", "icon-192.png"), await png(full, 192));
await writeFile(out("public", "icon-512.png"), await png(full, 512));
await writeFile(out("public", "icon-512-maskable.png"), await png(maskable, 512));
await writeFile(out("src", "app", "favicon.ico"), ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(mini, size) })))));

console.log("Значки пересобраны.");
