"use client";

import { CalendarDays, ChefHat, ListChecks, Palette, Refrigerator, X } from "lucide-react";
import * as React from "react";
import { create } from "zustand";
import { BrandMark } from "@/components/brand-mark";
import { SafariBarArt } from "@/components/install-steps";
import { NavArt } from "@/components/nav-art";
import { StepVisual } from "@/components/recipes/step-visual";
import { Button } from "@/components/ui/button";
import { needsInstallBanner, readInstallEnv } from "@/lib/install-env";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Повторный запуск обучения (кнопка в профиле). */
export const useTour = create<{ replay: boolean; start: () => void; end: () => void }>((set) => ({
  replay: false,
  start: () => set({ replay: true }),
  end: () => set({ replay: false }),
}));

type Slide = { icon: React.ReactNode; title: string; text: string; art?: React.ReactNode };

/** Слайд только для iPhone и iPad: как поставить сайт на экран «Домой» (Safari → «Поделиться» → «На экран “Домой”» → «Добавить»). */
const INSTALL_SLIDE: Slide = {
  icon: <BrandMark size={72} className="rounded-2xl shadow-none" />,
  title: "Поставьте на экран «Домой»",
  text: "В Safari нажмите «Поделиться» (квадрат со стрелкой вверх), пролистайте меню до «На экран “Домой”» и нажмите «Добавить». Значок появится на рабочем столе, и сайт будет открываться как приложение. Подробнее: «Как пользоваться» в профиле.",
  art: <SafariBarArt />,
};

const SLIDES: Slide[] = [
  {
    icon: <BrandMark size={72} className="rounded-2xl shadow-none" />,
    title: "Добро пожаловать",
    text: "«Самобранка» составит меню под ваш бюджет и соберёт список покупок. Покажем за минуту, как всё устроено. Подробная инструкция есть в профиле: «Как пользоваться».",
  },
  {
    icon: <NavArt name="planner" className="size-14" />,
    title: "1. Составьте меню",
    text: "Выберите свой город (кнопка вверху — от него зависят магазины и цены), укажите бюджет, на сколько дней, сколько человек едят и в какие магазины ходите. Нажмите «Составить меню»: блюда подберутся за секунды.",
  },
  {
    icon: <CalendarDays className="size-10" />,
    title: "2. Меню по дням",
    text: "В «Меню» переключайте дни. Блюдо не понравилось? «Заменить» подберёт другое, а «Добавить блюдо» добавит своё. «Поделиться» отправит меню в мессенджер.",
  },
  {
    icon: <ListChecks className="size-10" />,
    title: "3. Покупайте по списку",
    text: "Продукты собраны по отделам, с учётом фасовки и цен. В магазине отмечайте купленное, а «Отметить всё» закрывает отдел сразу. Семья увидит галочки на своих телефонах.",
  },
  {
    icon: <Refrigerator className="size-10" />,
    title: "4. Холодильник",
    text: "Добавьте продукты, которые уже есть: их не придётся покупать. По ним подскажем блюда в «Что приготовить» и напомним о сроке годности.",
  },
  {
    icon: <ChefHat className="size-10" />,
    title: "5. Готовьте по шагам",
    text: "В рецепте нажмите «Режим готовки»: крупные шаги, картинки, таймеры, экран не гаснет. Цены пока ориентировочные, их можно поправить в разделе «Магазины».",
    art: <StepVisual actions={["fry"]} colors={["#f59a2b", "#ecd08a", "#ea4a3c"]} />,
  },
  {
    icon: <Palette className="size-10" />,
    title: "6. Оформите под себя",
    text: "Кнопка с палитрой вверху меняет цвет, фон, рамки и тени сайта. Если что-то непонятно или сломалось, нажмите кнопку со спасательным кругом и напишите нам.",
  },
];

/** Короткое обучение: показывается один раз новому пользователю, его можно пропустить. */
export function Tour() {
  const setDone = useApp((s) => s.setTourDone);
  const { replay, end } = useTour();
  const [i, setI] = React.useState(0);
  const [ios, setIos] = React.useState(false);
  React.useEffect(() => setIos(needsInstallBanner(readInstallEnv())), []);
  // Слайд про «Домой» идёт сразу после приветствия и только там, где он нужен: на iPhone и iPad, пока сайт не поставлен на экран.
  const slides = React.useMemo(() => (ios ? [SLIDES[0], INSTALL_SLIDE, ...SLIDES.slice(1)] : SLIDES), [ios]);
  const primary = React.useRef<HTMLButtonElement>(null);

  // Само поверх сайта не открывается: новому гостю сначала показываем ценность, а обучение предлагает карточка на главной (TourPrompt).
  const open = replay;
  const close = React.useCallback(() => {
    setDone(true);
    end();
    setI(0);
  }, [setDone, end]);

  React.useEffect(() => {
    if (!open) return;
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") setI((v) => Math.min(v + 1, slides.length - 1));
      if (e.key === "ArrowLeft") setI((v) => Math.max(v - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, slides.length]);

  if (!open) return null;
  const s = slides[Math.min(i, slides.length - 1)];
  const last = i >= slides.length - 1;

  return (
    <div className="fade-in fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:items-center" role="dialog" aria-modal="true" aria-label="Обучение">
      <div className="pop-in relative flex w-full max-w-md flex-col overflow-hidden rounded-2xl bg-card shadow-2xl" style={{ transformOrigin: "bottom center" }}>
        <button type="button" onClick={close} className="press absolute right-3 top-3 z-10 inline-flex cursor-pointer items-center gap-1 rounded-lg bg-card/90 px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-sm hover:text-foreground">
          Пропустить <X className="size-4" />
        </button>

        <div key={i} className="rise-in-slide">
          <div className="grid h-52 place-items-center bg-primary-soft text-brand">
            {s.art ? (
              <div className="w-full max-w-xs px-4 pt-8">{s.art}</div>
            ) : (
              <span className="grid size-24 place-items-center rounded-2xl bg-card">{s.icon}</span>
            )}
          </div>
          <div className="px-6 pt-5">
            <h2 className="font-display text-xl leading-tight">{s.title}</h2>
            <p className="mt-2 min-h-[8rem] text-[15px] leading-relaxed text-muted-foreground">{s.text}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-6" role="tablist" aria-label="Шаги обучения">
          {slides.map((_, k) => (
            <button key={k} type="button" role="tab" aria-selected={k === i} aria-label={`Шаг ${k + 1}`} onClick={() => setI(k)} className={cn("h-2 cursor-pointer rounded-full transition-all duration-300", k === i ? "w-6 bg-primary" : "w-2 bg-border")} />
          ))}
        </div>

        <div className="flex gap-2 p-5 pt-4">
          {i > 0 && (
            <Button variant="outline" size="lg" onClick={() => setI(i - 1)}>
              Назад
            </Button>
          )}
          <Button ref={primary} size="lg" className="flex-1" onClick={() => (last ? close() : setI(i + 1))}>
            {last ? "Начать" : "Далее"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Одна строка на главной вместо окна на весь экран: обучение по желанию. Пропадает после просмотра или крестика. */
export function TourPrompt() {
  const hydrated = useApp((s) => s.hydrated);
  const done = useApp((s) => s.tourDone);
  const setDone = useApp((s) => s.setTourDone);
  const start = useTour((s) => s.start);
  if (!hydrated || done) return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-2.5 text-sm">
      <span className="min-w-0 flex-1">Первый раз здесь? Покажем за минуту, как всё устроено.</span>
      <Button size="sm" variant="outline" onClick={() => { setDone(true); start(); }}>
        Показать
      </Button>
      <button type="button" aria-label="Не нужно" onClick={() => setDone(true)} className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-black/5">
        <X className="size-4" />
      </button>
    </div>
  );
}
