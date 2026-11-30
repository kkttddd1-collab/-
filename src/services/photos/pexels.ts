/** Подбор фотографии блюда через официальный API Pexels (бесплатный ключ). Используется при сборке (seed). */

export interface PhotoResult {
  url: string;
  author: string;
  pageUrl: string;
}

interface PexelsPhoto {
  width?: number;
  height?: number;
  alt?: string;
  url?: string;
  photographer?: string;
  src?: { large?: string; medium?: string };
}

/** Выбирает из ответа Pexels подходящее фото: горизонтальное, лучше всего подходящее по описанию. */
export function pickPhoto(json: unknown, query: string): PhotoResult | null {
  const photos = ((json as { photos?: PexelsPhoto[] })?.photos ?? []).filter((p) => p.src?.large && p.photographer && p.url);
  if (!photos.length) return null;
  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
  const score = (p: PexelsPhoto) => {
    const alt = (p.alt ?? "").toLowerCase();
    const landscape = (p.width ?? 1) >= (p.height ?? 1) ? 2 : 0;
    return landscape + words.filter((w) => alt.includes(w.slice(0, 5))).length;
  };
  const best = [...photos].sort((a, b) => score(b) - score(a))[0];
  return { url: best.src!.large!, author: best.photographer!, pageUrl: best.url! };
}

export class PexelsError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function searchPhoto(query: string, apiKey: string, fetchImpl: typeof fetch = fetch): Promise<PhotoResult | null> {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=8&orientation=landscape`;
  const res = await fetchImpl(url, { headers: { Authorization: apiKey }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new PexelsError(`Pexels: ${res.status}`, res.status);
  return pickPhoto(await res.json(), query);
}
