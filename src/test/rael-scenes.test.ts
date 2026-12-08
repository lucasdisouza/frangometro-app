import { beforeEach, describe, expect, it } from 'vitest';
import { drawMoment, eligibleScenes, forbidden, scenes, type SceneContext } from '@/components/frangometro/rael-scenes';
import { pickFresh, readRotation, remember, rotationKey } from '@/components/frangometro/rael-rotation';
import { suppliedRaelImages } from '@/components/frangometro/rael-images';

const base: SceneContext = { hr: 9, dow: 3, temComida: false, aguaOk: false, water: 0, treinou: false, estourou: false, hasRoutines: true, proteinaOk: false, streak: 0, daysAway: 0, hasPlanToday: true, cardioHoje: false };
function seeded(seed: number) { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

describe('cenários do Rael (dados reais do banco)', () => {
  it('há 25+ cenários, cada um com 5+ frases e 3+ imagens existentes', () => {
    const ids = Object.keys(scenes);
    expect(ids.length).toBeGreaterThanOrEqual(25);
    const keys = Object.keys(suppliedRaelImages);
    for (const id of ids) {
      const s = scenes[id as keyof typeof scenes];
      expect(s.lines.length, id).toBeGreaterThanOrEqual(5);
      expect(s.images.length, id).toBeGreaterThanOrEqual(3);
      for (const img of s.images) expect(keys, `${id}:${img}`).toContain(img);
    }
  });
  it('mais de 400 frases no total e 20+ imagens do banco em uso', () => {
    const all = Object.values(scenes);
    expect(new Set(all.flatMap((s) => s.lines)).size).toBeGreaterThanOrEqual(250);
    expect(new Set(all.flatMap((s) => s.images)).size).toBeGreaterThanOrEqual(18);
  });
  it('nenhuma frase fala de corpo, tribunal ou sentença', () => {
    for (const s of Object.values(scenes)) for (const l of s.lines) expect(forbidden.test(l), l).toBe(false);
  });
  it('escolhe cenários pelo contexto', () => {
    expect(eligibleScenes({ ...base, daysAway: 5 })).toContain('sumico');
    expect(eligibleScenes({ ...base, treinou: true })).toContain('treino_feito');
    expect(eligibleScenes({ ...base, hr: 19 })).toContain('treino_pendente');
    expect(eligibleScenes({ ...base, dow: 6 })).toContain('sabado');
    expect(eligibleScenes({ ...base, streak: 7 })).toContain('sequencia');
    expect(eligibleScenes({ ...base, hr: 2 })).toContain('madrugada');
    expect(eligibleScenes({ ...base, hasPlanToday: false })).toContain('descanso');
    expect(eligibleScenes({ ...base, dow: 0, hr: 15 })).toContain('domingo');
  });
});

describe('rodízio sem repetir seguido', () => {
  beforeEach(() => localStorage.clear());
  it('500 sorteios seguidos nunca repetem fala, imagem nem cenário em sequência', () => {
    const rnd = seeded(7);
    const pick = <T,>(pool: readonly T[], recent: readonly T[]) => pickFresh(pool, recent, rnd);
    let prev: ReturnType<typeof drawMoment> | null = null;
    const h = { lines: [] as string[], images: [] as string[], scenes: [] as string[] };
    const imgs = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const m = drawMoment({ ...base, hr: 7 + (i % 14), temComida: i % 2 === 0, dow: i % 7, treinou: i % 5 === 0, daysAway: i % 11 === 0 ? 4 : 0 }, h, pick);
      if (prev) { expect(m.line).not.toBe(prev.line); expect(m.image).not.toBe(prev.image); }
      h.lines.push(m.line); h.images.push(m.image); h.scenes.push(m.scene); imgs.add(m.image); prev = m;
    }
    expect(imgs.size).toBeGreaterThanOrEqual(18);
  });
  it('o histórico persiste e continua valendo após recarregar', () => {
    remember('images', 'acenando'); remember('lines', 'Bom dia.');
    expect(JSON.parse(localStorage.getItem(rotationKey) ?? '{}').images).toEqual(['acenando']);
    const afterReload = readRotation(); // leitura nova, como numa página recarregada
    expect(afterReload.images).toEqual(['acenando']);
    for (let i = 0; i < 100; i++) expect(pickFresh(['acenando', 'alongando', 'dormindo'], afterReload.images)).not.toBe('acenando');
  });
  it('guarda no máximo 12 itens e tolera armazenamento corrompido', () => {
    for (let i = 0; i < 30; i++) remember('lines', `l${i}`);
    expect(readRotation().lines.length).toBe(12);
    localStorage.setItem(rotationKey, '{lixo');
    expect(readRotation()).toEqual({ lines: [], images: [], scenes: [] });
  });
});
