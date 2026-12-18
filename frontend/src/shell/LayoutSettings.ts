import { createContext, useState } from "react";
import type { SetStateAction } from "react";

export type LayoutOption = { label: string; visible: boolean; change: (visible: boolean) => void };
export const LayoutSettings = createContext<LayoutOption[]>([]);

export function useLayoutPreference(name: string) {
  const key = "layout." + name;
  const [visible, setVisible] = useState(() => {
    try { return localStorage.getItem(key) !== "false"; }
    catch { return true; }
  });
  function change(value: SetStateAction<boolean>) {
    const next = typeof value === "function" ? value(visible) : value;
    setVisible(next);
    try { localStorage.setItem(key, String(next)); }
    catch { /* Storage may be unavailable in private browsing. */ }
  }
  return [visible, change, setVisible] as const;
}
