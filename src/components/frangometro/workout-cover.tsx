import { useEffect, useRef, useSyncExternalStore } from "react";
import { Camera, Trash2 } from "lucide-react";
import { storagePrefix } from "./local-state";

// Foto de destaque do treino: guardada só neste aparelho, reduzida, separada do histórico.
const KEY = storagePrefix + "workout-covers";
// Ficam só no aparelho: 15 capas menores cabem folgadas sem apertar o espaço dos registros.
const MAX_KEPT = 15;
const MAX_SIDE = 720;
const listeners = new Set<() => void>();
let cache: { raw: string | null; map: Record<string, string> } = { raw: null, map: {} };

function read(): Record<string, string> {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    /* sem armazenamento */
  }
  if (raw === cache.raw) return cache.map;
  let map: Record<string, string> = {};
  try {
    if (raw) map = JSON.parse(raw) as Record<string, string>;
  } catch {
    map = {};
  }
  cache = { raw, map };
  return map;
}
function emit() {
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}

export function setWorkoutCover(id: string, src: string | null) {
  const map = { ...read() };
  delete map[id];
  if (src) map[id] = src; // reinsere no fim: o mais novo fica por último
  const ids = Object.keys(map);
  for (const old of ids.slice(0, Math.max(0, ids.length - MAX_KEPT))) delete map[old];
  // Sem espaço: solta as capas mais antigas até caber (a nova fica por último).
  for (;;) {
    try {
      localStorage.setItem(KEY, JSON.stringify(map));
      break;
    } catch {
      const oldest = Object.keys(map)[0];
      if (!oldest || Object.keys(map).length <= 1) break;
      delete map[oldest];
    }
  }
  emit();
}
export function useWorkoutCover(id: string | undefined): string | undefined {
  const map = useSyncExternalStore(subscribe, read, () => ({}) as Record<string, string>);
  return id ? map[id] : undefined;
}

export function shrinkToCover(src: CanvasImageSource & { width: number; height: number }, maxSide = MAX_SIDE): string {
  const k = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(src.width * k));
  c.height = Math.max(1, Math.round(src.height * k));
  c.getContext("2d")?.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

/** Reduz uma foto escolhida para JPEG com o lado maior em `maxSide` px. */
export async function shrinkImageFile(f: File, maxSide = MAX_SIDE): Promise<string> {
  if (typeof createImageBitmap === "function") {
    try {
      const bm = await createImageBitmap(f, { imageOrientation: "from-image" });
      const out = shrinkToCover(bm, maxSide);
      bm.close();
      return out;
    } catch {
      /* tenta o jeito antigo */
    }
  }
  const url = URL.createObjectURL(f);
  try {
    const im = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error("img"));
      i.src = url;
    });
    return shrinkToCover(im, maxSide);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Foto grande no card "Último treino". Sem foto, não aparece. */
export function WorkoutCoverCard({ id, onOpen }: { id: string; onOpen: () => void }) {
  const src = useWorkoutCover(id);
  if (!src) return null;
  return (
    <button
      type="button"
      className="wc-card"
      onClick={onOpen}
      aria-label="Abrir detalhes do treino"
    >
      <img src={src} alt="Foto do treino" />
    </button>
  );
}

/** Fundo desfocado atrás do cabeçalho: aparece conforme a folha rola. */
export function WorkoutCoverBackdrop({ id }: { id: string }) {
  const src = useWorkoutCover(id);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const body = el?.closest(".topic-screen-body") as HTMLElement | null;
    const sheet = el?.closest(".e-sheet") as HTMLElement | null;
    if (!el || !body || !sheet) return;
    const sync = () => {
      const hero = body.querySelector(".wc-hero") as HTMLElement | null;
      const range = Math.max(120, (hero?.offsetHeight ?? 260) * 0.7);
      const p = Math.max(0, Math.min(1, body.scrollTop / range));
      sheet.style.setProperty("--wc-p", p.toFixed(3));
      sheet.dataset["wcOn"] = p > 0.55 ? "1" : "0";
    };
    sync();
    body.addEventListener("scroll", sync, { passive: true });
    return () => {
      body.removeEventListener("scroll", sync);
      sheet.style.removeProperty("--wc-p");
      delete sheet.dataset["wcOn"];
    };
  }, [src]);
  if (!src) return null;
  return (
    <div ref={ref} className="wc-bg" aria-hidden="true">
      <img src={src} alt="" />
    </div>
  );
}

/** Foto no topo do detalhe, ou convite discreto para adicionar. */
export function WorkoutCoverHero({ id }: { id: string }) {
  const src = useWorkoutCover(id);
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      setWorkoutCover(id, await shrinkImageFile(f));
    } catch {
      /* arquivo inválido: segue sem foto */
    }
  };
  const input = (label: string, extra = "") => (
    <label className={`wc-pick ${extra}`}>
      <Camera />
      {label}
      <input type="file" accept="image/*" onChange={pick} />
    </label>
  );
  if (!src) return input("Adicionar foto", "wc-add");
  return (
    <div className="wc-hero-box">
      <figure className="wc-hero">
        <img src={src} alt="Foto do treino" />
      </figure>
      <div className="wc-hero-actions">
        {input("Trocar")}
        <button type="button" className="wc-pick" onClick={() => setWorkoutCover(id, null)}>
          <Trash2 />
          Remover
        </button>
      </div>
    </div>
  );
}
