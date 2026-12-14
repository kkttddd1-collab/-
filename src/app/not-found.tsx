import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Страница не найдена" };

export default function NotFound() {
  return (
    <div className="py-8">
      <EmptyState
        icon={<SearchX />}
        title="Такой страницы нет"
        text="Возможно, ссылка устарела или в адресе опечатка. Начните с главной или загляните в рецепты."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/">На главную</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/recipes">Рецепты</Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}
