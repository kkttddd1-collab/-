"use client";

import * as React from "react";
import { applyAppearance } from "@/lib/appearance";
import { useApp } from "@/store/app-store";

/** Применяет выбранное оформление к странице (при загрузке, при входе в аккаунт и при каждом изменении). */
export function AppearanceApplier() {
  const hydrated = useApp((s) => s.hydrated);
  const appearance = useApp((s) => s.appearance);
  React.useEffect(() => {
    if (hydrated) applyAppearance(appearance);
  }, [hydrated, appearance]);
  return null;
}
