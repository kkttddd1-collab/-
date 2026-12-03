import type { Metadata } from "next";

export const metadata: Metadata = { title: "Рецепты" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
