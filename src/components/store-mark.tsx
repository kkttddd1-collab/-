"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Store } from "@/domain/types";
import { fileToLogoDataUrl } from "@/lib/image-resize";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

const SIZES = { xs: "size-5 rounded-md text-[10px]", sm: "size-8 rounded-lg text-sm", md: "size-11 rounded-xl text-lg" } as const;

/** Логотип магазина: загруженный пользователем или цветная заглушка с первой буквой. */
export function StoreMark({ store, size = "md", className }: { store: Pick<Store, "id" | "name" | "color">; size?: keyof typeof SIZES; className?: string }) {
  const logo = useApp((s) => s.storeLogos[store.id]);
  if (logo)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt={store.name} className={cn("shrink-0 bg-white object-contain ring-1 ring-black/10", SIZES[size], className)} />;
  return (
    <span className={cn("grid shrink-0 place-items-center font-medium text-white", SIZES[size], className)} style={{ background: store.color }} aria-hidden>
      {store.name[0]}
    </span>
  );
}

/** Кнопки «Загрузить логотип» / «Убрать» для магазина. */
export function LogoUploader({ store }: { store: Pick<Store, "id" | "name"> }) {
  const logo = useApp((s) => s.storeLogos[store.id]);
  const setStoreLogo = useApp((s) => s.setStoreLogo);
  const input = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={`Логотип: ${store.name}`}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            setStoreLogo(store.id, await fileToLogoDataUrl(file));
            toast.success(`Логотип «${store.name}» сохранён`);
          } catch (err) {
            toast.error((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
      <Button size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
        <ImagePlus /> {logo ? "Заменить логотип" : "Загрузить логотип"}
      </Button>
      {logo && (
        <Button size="icon-sm" variant="ghost" aria-label="Убрать логотип" onClick={() => setStoreLogo(store.id, null)}>
          <Trash2 />
        </Button>
      )}
    </>
  );
}
