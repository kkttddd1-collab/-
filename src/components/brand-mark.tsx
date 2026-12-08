import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Знак «Самобранки»: навес рыночного прилавка и корзина с продуктами.
 * Рисунок лежит в `public/brand/` и собирается скриптом `scripts/make-icons.mjs`.
 * От 44 px показывается подробный рисунок, мельче — упрощённый (иначе мелочь превращается в пятно).
 */
export function BrandMark({ size, className }: { size: number; className?: string }) {
  return (
    <Image
      src={size >= 44 ? "/brand/mark.svg" : "/brand/mark-mini.svg"}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      unoptimized
      className={cn("shrink-0 rounded-[22%] shadow-sm", className)}
    />
  );
}
