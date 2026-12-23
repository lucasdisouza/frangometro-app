import { createContext, useContext } from "react";
// Contexto leve do Papo: a conversa pesada (ai-elements) só carrega ao abrir.
export type RaelPapoValue = { consent: boolean; setConsent: (v: boolean) => void; open: (text?: string, reports?: boolean) => void };
export const RaelPapoContext = createContext<RaelPapoValue | null>(null);
export function useRaelPapo() {
  const value = useContext(RaelPapoContext);
  if (!value) throw new Error("RaelPapoProvider required");
  return value;
}
export function openRaelPapo(text = "", reports = false) {
  window.dispatchEvent(new CustomEvent("frango-open-papo", { detail: { text, reports } }));
}
