import type { Metadata } from "next";
import { RECIPES } from "@/data/recipes";

const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));

/** Название рецепта во вкладке браузера и в ссылках; свои рецепты пользователя — просто «Рецепт». */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const r = BY_ID.get(decodeURIComponent(id));
  // Раздел «Рецепты» задаёт свой заголовок, поэтому общий шаблон «… · Самобранка» сюда не доходит — пишем полностью.
  return { title: { absolute: `${r ? r.name : "Рецепт"} · Самобранка` } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
