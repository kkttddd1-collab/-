/** Сжимает картинку-логотип до квадрата ≤ 128 px и возвращает data URL (≤ ~60 КБ). Работает только в браузере. */
export async function fileToLogoDataUrl(file: File, size = 128): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif|heic|heif)$/i.test(file.type) && !file.type.startsWith("image/")) throw new Error("Выберите файл-картинку");
  if (file.size > 8 * 1024 * 1024) throw new Error("Файл слишком большой (больше 8 МБ)");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Не удалось прочитать картинку. Попробуйте PNG или JPG.");
  });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Браузер не поддерживает обработку картинок");
  // вписываем по центру, не искажая пропорции
  const k = Math.min(size / bitmap.width, size / bitmap.height);
  const w = bitmap.width * k;
  const h = bitmap.height * k;
  ctx.drawImage(bitmap, (size - w) / 2, (size - h) / 2, w, h);
  bitmap.close?.();
  let url = canvas.toDataURL("image/png");
  if (url.length > 60_000) url = canvas.toDataURL("image/jpeg", 0.85); // тяжёлый PNG → JPEG
  if (url.length > 79_000) throw new Error("Картинка слишком сложная, выберите более простой логотип");
  return url;
}
