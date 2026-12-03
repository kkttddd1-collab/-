import type { Metadata } from "next";

export const metadata: Metadata = { title: "Печать списка" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
