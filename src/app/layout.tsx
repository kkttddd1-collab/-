import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Onest, Playfair_Display } from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { Providers } from "@/components/providers";
import { themeScript } from "@/components/providers/theme";
import "./globals.css";

const onest = Onest({ subsets: ["latin", "cyrillic"], weight: ["400", "500"], variable: "--font-onest", display: "swap" });
/** Слово «Самобранка» в логотипе и все заголовки (класс font-display). */
const playfair = Playfair_Display({ subsets: ["latin", "cyrillic"], weight: ["600"], variable: "--font-playfair", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Самобранка: меню на неделю и список покупок", template: "%s · Самобранка" },
  description: "Меню на неделю под ваш бюджет и точный список покупок с расчётом стоимости.",
  applicationName: "Самобранка",
  appleWebApp: { capable: true, title: "Самобранка", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f5ef" },
    { media: "(prefers-color-scheme: dark)", color: "#191712" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning className={`${onest.variable} ${playfair.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}
