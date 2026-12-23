import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { RaelPapoContext } from "./rael-papo-context";
const RaelPapoProvider = lazy(() => import("./rael-chat").then(m => ({ default: m.RaelPapoProvider })));
const CONSENT_KEY = "frangometro:rael-local:data-consent";
// Casca leve: mantém o contexto e o consentimento; a conversa (chunk pesado)
// só monta na primeira abertura, sem remontar as telas.
export function RaelPapoShell({ children }: { children: ReactNode }) {
  const [consent, setConsentState] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pending = useRef<{ text?: string; reports?: boolean } | null>(null);
  useEffect(() => { try { setConsentState(JSON.parse(localStorage.getItem(CONSENT_KEY) || "false") === true); } catch { /* aparelho sem storage */ } }, []);
  const setConsent = useCallback((v: boolean) => { setConsentState(v); try { localStorage.setItem(CONSENT_KEY, JSON.stringify(v)); } catch { /* idem */ } }, []);
  const open = useCallback((text = "", reports = false) => {
    window.dispatchEvent(new Event("frango-papo-opening"));
    if (!mounted) { pending.current = { text, reports }; setMounted(true); return; }
    window.dispatchEvent(new CustomEvent("frango-open-papo", { detail: { text, reports } }));
  }, [mounted]);
  useEffect(() => {
    const handler = (e: Event) => {
      if (mounted) return;
      pending.current = (e as CustomEvent<{ text?: string; reports?: boolean }>).detail ?? {};
      window.dispatchEvent(new Event("frango-papo-opening"));
      setMounted(true);
    };
    window.addEventListener("frango-open-papo", handler);
    return () => window.removeEventListener("frango-open-papo", handler);
  }, [mounted]);
  useEffect(() => {
    if (!mounted || !pending.current) return;
    const detail = pending.current; pending.current = null;
    const t = setTimeout(() => window.dispatchEvent(new CustomEvent("frango-open-papo", { detail })), 90);
    return () => clearTimeout(t);
  }, [mounted]);
  return <RaelPapoContext.Provider value={{ consent, setConsent, open }}>{children}{mounted && <Suspense fallback={null}><RaelPapoProvider consent={consent} setConsent={setConsent}>{null}</RaelPapoProvider></Suspense>}</RaelPapoContext.Provider>;
}
