"use client";

import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";
import { Tour } from "@/components/onboarding/tour";
import { AppearanceApplier } from "./appearance-applier";
import { CatalogProvider } from "./catalog-provider";
import { LeftoverSync } from "./leftover-sync";
import { SwRegister } from "./sw-register";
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
          <AppearanceApplier />
          <Tour />
          <SwRegister />
          <LeftoverSync />
        </SyncProvider>
      </CatalogProvider>
      <Toaster position="top-center" offset={{ top: 64 }} mobileOffset={{ top: 64 }} richColors closeButton toastOptions={{ className: "rounded-xl" }} />
    </SessionProvider>
  );
}
