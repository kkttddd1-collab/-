import type { MetadataRoute } from "next";

/** Описание приложения: название, цвета и значки для установки на экран «Домой». */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Умная продуктовая корзина",
    short_name: "Умная корзина",
    description: "Меню на неделю под ваш бюджет и точный список покупок.",
    lang: "ru",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f8f6",
    theme_color: "#1f8a4c",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
