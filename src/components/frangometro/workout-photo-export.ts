// Carregar imagens e exportar o canvas da Foto do treino com planos B (iOS Safari: memória, canvas contaminado).
export class PhotoError extends Error {
  constructor(public code: 'tainted' | 'memory' | 'format' | 'unknown', message: string) { super(message); }
}

const MAX_SIDE = 2400;

export function describeError(e: unknown): string {
  const code = e instanceof PhotoError ? e.code : 'unknown';
  const raw = e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 80) : String(e).slice(0, 80);
  const base = code === 'tainted' ? 'Uma imagem veio de fora do app e o aparelho bloqueou a exportação. Tire o Rael ou troque a foto e tente de novo.'
    : code === 'memory' ? 'O aparelho ficou sem memória para gerar a imagem. Feche outros apps ou use o formato Feed e tente de novo.'
    : code === 'format' ? 'Esse formato de foto não é aceito. Tire a foto de novo pela câmera ou escolha outra.'
    : 'Não consegui gerar a imagem.';
  return `${base} (${code === 'unknown' ? raw : code})`;
}

export function loadImage(src: string, anon = false) {
  return new Promise<HTMLImageElement>((ok, no) => {
    const im = new Image(); if (anon) im.crossOrigin = 'anonymous';
    im.onload = () => ok(im); im.onerror = () => no(new PhotoError('format', 'img')); im.src = src;
  });
}

// Imagem do app (Rael): baixa como blob local, assim o canvas nunca fica contaminado por origem externa.
export async function loadLocalImage(src: string): Promise<HTMLImageElement> {
  try {
    const r = await fetch(src); if (!r.ok) throw new Error(String(r.status));
    const url = URL.createObjectURL(await r.blob());
    try { return await loadImage(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
  } catch { return loadImage(src, true); }
}

// Foto da galeria: reduz para no máximo MAX_SIDE e libera a original (poupa memória no iPhone).
export async function loadPhotoFile(file: File): Promise<HTMLImageElement | HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const im = await loadImage(url);
    const big = Math.max(im.naturalWidth, im.naturalHeight);
    if (big <= MAX_SIDE) return im;
    const s = MAX_SIDE / big, c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
    const g = c.getContext('2d'); if (!g) throw new PhotoError('memory', 'ctx');
    g.drawImage(im, 0, 0, c.width, c.height);
    im.src = ''; return c;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}

function toBlob(c: HTMLCanvasElement, q: number) { return new Promise<Blob | null>(ok => { try { c.toBlob(ok, 'image/jpeg', q); } catch { ok(null); } }); }

function dataUrlToBlob(u: string) {
  const [h, b] = u.split(','); const bin = atob(b ?? ''); const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: /:(.*?);/.exec(h ?? '')?.[1] ?? 'image/jpeg' });
}

async function once(c: HTMLCanvasElement, q: number): Promise<Blob> {
  try {
    const b = await toBlob(c, q); if (b && b.size > 0) return b;
    const u = c.toDataURL('image/jpeg', q); if (u.startsWith('data:image/jpeg') && u.length > 1000) return dataUrlToBlob(u);
    throw new PhotoError('memory', 'toBlob vazio');
  } catch (e) {
    if (e instanceof PhotoError) throw e;
    if (e instanceof Error && e.name === 'SecurityError') throw new PhotoError('tainted', e.message);
    throw e;
  }
}

// Tenta no tamanho cheio; se falhar por memória, 75% e 50%.
export async function exportCanvas(c: HTMLCanvasElement): Promise<Blob> {
  let last: unknown;
  for (const s of [1, .75, .5]) {
    try {
      if (s === 1) return await once(c, .92);
      const t = document.createElement('canvas'); t.width = Math.round(c.width * s); t.height = Math.round(c.height * s);
      const g = t.getContext('2d'); if (!g) throw new PhotoError('memory', 'ctx');
      g.drawImage(c, 0, 0, t.width, t.height);
      return await once(t, .9);
    } catch (e) { last = e; if (e instanceof PhotoError && e.code === 'tainted') throw e; }
  }
  throw last;
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
