import { BookOpen, ChevronLeft, ChevronRight, Copy, Ellipsis, Search, Share, SquarePlus, Star } from "lucide-react";
import * as React from "react";
import { BrandMark } from "@/components/brand-mark";
import { cn } from "@/lib/utils";

/*
 * Как поставить сайт на экран «Домой» в Safari на iPhone.
 * Здесь только картинки-подсказки и текст, без состояния: компонент годится и для страницы справки (серверной),
 * и для баннера на главной, и для окна обучения. Баннер и определение iPhone: install-banner.tsx, lib/install-env.ts.
 */

/** Подсвеченный элемент на картинке-подсказке: кружок с кольцом, чтобы сразу было видно, куда нажимать. */
function Mark({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-grid place-items-center rounded-full bg-primary text-primary-foreground ring-4 ring-primary/25", className)}>{children}</span>;
}

/** Нижняя панель Safari с подсвеченной кнопкой «Поделиться». */
export function SafariBarArt({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("w-full rounded-2xl border bg-card px-4 py-2.5 shadow-sm", className)}>
      <div className="flex items-center justify-between text-muted-foreground">
        <ChevronLeft className="size-5 opacity-60" />
        <ChevronRight className="size-5 opacity-40" />
        <Mark className="size-9">
          <Share className="size-[18px]" />
        </Mark>
        <BookOpen className="size-5 opacity-60" />
        <Copy className="size-5 opacity-60" />
      </div>
    </div>
  );
}

function SheetRow({ icon, label, active }: { icon: React.ReactNode; label: string; active?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 px-3.5 py-2.5", active ? "bg-primary-soft font-semibold text-brand" : "text-muted-foreground")}>
      <span className="truncate">{label}</span>
      {active ? <Mark className="size-8">{icon}</Mark> : <span className="grid size-8 place-items-center opacity-60">{icon}</span>}
    </div>
  );
}

/** Меню «Поделиться» с подсвеченной строкой «На экран „Домой“». */
export function ShareSheetArt({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("w-full divide-y overflow-hidden rounded-2xl border bg-card text-sm shadow-sm", className)}>
      <SheetRow icon={<Copy className="size-[18px]" />} label="Скопировать" />
      <SheetRow icon={<Star className="size-[18px]" />} label="Добавить в избранное" />
      <SheetRow icon={<SquarePlus className="size-[18px]" />} label="На экран «Домой»" active />
      <SheetRow icon={<Search className="size-[18px]" />} label="Найти на странице" />
    </div>
  );
}

/** Окно «На экран „Домой“» с подсвеченной кнопкой «Добавить». */
export function AddSheetArt({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("w-full overflow-hidden rounded-2xl border bg-card text-sm shadow-sm", className)}>
      <div className="flex items-center justify-between border-b px-3.5 py-2.5">
        <span className="text-muted-foreground">Отменить</span>
        <Mark className="rounded-full px-3 py-1 text-[13px] font-semibold">Добавить</Mark>
      </div>
      <div className="flex items-center gap-3 p-3.5">
        <BrandMark size={48} />
        <div className="min-w-0">
          <p className="font-semibold leading-tight">Самобранка</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">Меню и список покупок</p>
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, children, art }: { n: number; title: string; children: React.ReactNode; art: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary font-display text-sm text-primary-foreground">{n}</span>
      <div className="min-w-0 flex-1">
        <h4 className="font-display text-[17px] leading-tight">{title}</h4>
        <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{children}</p>
        <div className="mt-2.5 max-w-xs">{art}</div>
      </div>
    </li>
  );
}

/**
 * Три шага с картинками. `safari={false}` (iPhone, но не Safari) добавляет подсказку открыть сайт в Safari;
 * без параметра подсказка тоже есть, но в виде обычной заметки внизу.
 */
export function InstallSteps({ safari, className }: { safari?: boolean | null; className?: string }) {
  return (
    <div className={cn("space-y-4", className)}>
      {safari === false && (
        <p className="rounded-xl bg-warning-soft p-3 text-sm text-warning" role="note">
          Похоже, сайт открыт не в Safari (например, в Telegram, ВКонтакте или другом браузере). Надёжнее всего добавлять на экран «Домой» именно из Safari: скопируйте адрес сайта и откройте его там.
        </p>
      )}
      <ol className="space-y-5">
        <Step n={1} title="Нажмите «Поделиться»" art={<SafariBarArt />}>
          Квадрат со стрелкой вверх на нижней панели Safari. Если панели не видно, чуть потяните страницу вниз. В новых версиях iOS кнопка может прятаться в меню <Ellipsis className="inline size-4 align-[-3px]" aria-label="три точки" /> рядом с адресной строкой, а на iPad она вверху справа.
        </Step>
        <Step n={2} title="Выберите «На экран “Домой”»" art={<ShareSheetArt />}>
          Список с действиями прокручивается: если нужной строки не видно, проведите по нему пальцем вверх. Ищите значок плюса в квадрате.
        </Step>
        <Step n={3} title="Нажмите «Добавить»" art={<AddSheetArt />}>
          Кнопка в правом верхнем углу. Значок «Самобранки» появится на рабочем столе, а запускать её надо оттуда: приложение откроется на весь экран, без адресной строки. Если iOS предложит переключатель «Открывать как веб-приложение», оставьте его включённым.
        </Step>
      </ol>
      <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
        Совет: сначала войдите в аккаунт, потом добавляйте на экран «Домой». Приложение с рабочего стола хранит данные отдельно от Safari, поэтому меню, составленное без входа, там может не появиться. С аккаунтом всё подтянется само.
      </p>
    </div>
  );
}
