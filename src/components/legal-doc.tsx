import Link from "next/link";
import type * as React from "react";
import { LEGAL_DATE } from "@/lib/legal";

/** Каркас юридической страницы: заголовок, дата редакции, разделы с нумерацией. */
export function LegalDoc({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl pb-6">
      <h1 className="font-display text-[28px] leading-8 lg:text-3xl lg:leading-9">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Редакция от {LEGAL_DATE}</p>
      <div className="mt-5 space-y-6 text-[15px] leading-relaxed">{children}</div>
      <p className="mt-8 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link href="/privacy" className="text-brand">
          Политика конфиденциальности
        </Link>
        <Link href="/terms" className="text-brand">
          Пользовательское соглашение
        </Link>
        <Link href="/" className="text-brand">
          На главную
        </Link>
      </p>
    </article>
  );
}

export function LegalSection({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="menu-h font-display mb-2 text-lg">
        {n}. {title}
      </h2>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

export function LegalList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}
