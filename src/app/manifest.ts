import type { MetadataRoute } from "next";

/** Описание приложения: название, цвета и значки для установки на экран «Домой». */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Самобранка: меню и покупки",
    short_name: "Самобранка",
    description: "Меню на неделю под ваш бюджет и точный список покупок.",
    lang: "ru",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f5f2",
    theme_color: "#a3234b",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
