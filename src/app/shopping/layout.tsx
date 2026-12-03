import type { Metadata } from "next";

export const metadata: Metadata = { title: "Список покупок" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
