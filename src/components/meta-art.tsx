import { cn } from "@/lib/utils";

/**
 * Мелкие цветные значки для строки «время · калории · цена» в карточках рецептов:
 * тот же тёплый контур и цвета, что у значков разделов (`nav-art.tsx`).
 */
export type MetaArtName = "clock" | "flame" | "coin";

const LINE = "var(--icon-line)";
const SOFT = "var(--icon-soft)";

function Shapes({ name }: { name: MetaArtName }) {
  switch (name) {
    case "clock":
      return (
        <>
          <circle cx="24" cy="25" r="17" fill={SOFT} />
          <path d="M24 14v11l7 4" stroke="#d63b2b" strokeWidth="3.6" />
        </>
      );
    case "flame":
      return (
        <>
          <path d="M24 4c2 8 12 12 12 25a12 12 0 0 1-24 0c0-6 3-9 5-12 1 4 3 5 4 5-2-8 0-13 3-18Z" fill="#e8483a" />
          <path d="M24 44a6 6 0 0 1-6-6c0-4 3-6 6-10 3 4 6 6 6 10a6 6 0 0 1-6 6Z" fill="#f4b83a" stroke="none" />
        </>
      );
    case "coin":
      return (
        <>
          <circle cx="24" cy="24" r="18" fill="#f4b83a" />
          <path d="M19 33V15h6a5 5 0 0 1 0 10h-6M16 28h11" stroke={LINE} strokeWidth="3" />
        </>
      );
  }
}

export function MetaArt({ name, className }: { name: MetaArtName; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden focusable="false" fill="none" stroke={LINE} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0", className)}>
      <Shapes name={name} />
    </svg>
  );
}
