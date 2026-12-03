/**
 * Распознавание текста чека прямо на телефоне (Tesseract в браузере, файлы лежат на нашем сайте, фото никуда не отправляется).
 * Перед распознаванием фото уменьшается/увеличивается до удобного размера и делается чёрно-белым с усиленной контрастностью.
 */
const TARGET_SIDE = 2400;

async function preprocess(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(2, TARGET_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const gray = new Uint8Array(w * h);
  const hist = new Uint32Array(256);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    gray[p] = g;
    hist[g]++;
  }
  // растягиваем контраст по 2–98 процентилям
  const total = w * h;
  let lo = 0;
  let hi = 255;
  for (let acc = 0, v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= total * 0.02) {
      lo = v;
      break;
    }
  }
  for (let acc = 0, v = 255; v >= 0; v--) {
    acc += hist[v];
    if (acc >= total * 0.02) {
      hi = v;
      break;
    }
  }
  const range = Math.max(1, hi - lo);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const v = Math.max(0, Math.min(255, Math.round(((gray[p] - lo) * 255) / range)));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/png"));
}

/** Возвращает распознанный текст чека. onProgress получает число от 0 до 1. */
export async function readReceiptText(file: File, onProgress?: (p: number) => void): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const prepared = await preprocess(file);
  const worker = await createWorker("rus", 1, {
    workerPath: "/tesseract/worker.min.js",
    corePath: "/tesseract/core/",
    langPath: "/tesseract/lang",
    workerBlobURL: false,
    gzip: true,
    logger: (m: { status?: string; progress?: number }) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") onProgress?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(prepared);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
