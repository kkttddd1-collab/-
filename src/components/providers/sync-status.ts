"use client";

import { create } from "zustand";

export type SyncStatus = "guest" | "loading" | "synced" | "saving" | "error" | "offline";

export const useSyncStatus = create<{
  status: SyncStatus;
  set: (s: SyncStatus) => void;
  /** Сколько ещё устройств этого аккаунта сейчас открыто. */
  peers: number;
  /** Когда с другого устройства в последний раз пришли изменения (мс). */
  remoteAt: number;
  historyVersion: number;
  bumpHistory: () => void;
}>((set) => ({
  status: "guest",
  set: (status) => set({ status }),
  peers: 0,
  remoteAt: 0,
  /** Увеличивается после сохранения меню в историю — список истории перезагружается. */
  historyVersion: 0,
  bumpHistory: () => set((s) => ({ historyVersion: s.historyVersion + 1 })),
}));
