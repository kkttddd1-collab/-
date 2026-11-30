"use client";

import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";
import { CatalogProvider } from "./catalog-provider";
import { HouseholdSync } from "./household-sync";
import { HistorySaver, SyncProvider } from "./sync-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <CatalogProvider>
        <SyncProvider>
          {children}
          <HistorySaver />
          <HouseholdSync />
        </SyncProvider>
      </CatalogProvider>
      <Toaster position="top-center" richColors closeButton toastOptions={{ className: "rounded-xl" }} />
    </SessionProvider>
  );
}
