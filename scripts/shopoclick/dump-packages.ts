// Выгружает упаковки каталога в JSON (для fetch.py): npx tsx scripts/shopoclick/dump-packages.ts > packages.json
import { PACKAGES, PRODUCTS } from "../../src/data/products";

const out = PRODUCTS.map((p) => ({
  id: p.id,
  name: p.name,
  unit: p.unit,
  packages: PACKAGES.filter((k) => k.productId === p.id).map((k) => ({ id: k.id, size: k.size, loose: !!k.loose, basePrice: k.basePrice })),
}));
console.log(JSON.stringify(out));
