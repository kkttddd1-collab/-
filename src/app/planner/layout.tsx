import type { Metadata } from "next";

export const metadata: Metadata = { title: "Составить меню" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
