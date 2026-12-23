import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { printNovidadeUrl } from '@/components/frangometro/novidades-prints';

// Otimizações restantes (23/12/2026): prints do Rael fora do JS, cache local
// de imagens/assets, busca de exercícios com índice e consulta de código
// de barras com cache. Trava pra não regredir pro chunk gigante.
describe('performance: prints, cache local e consultas', () => {
  it('print da novidade é arquivo WebP individual no tema atual', () => {
    expect(printNovidadeUrl('light', 'app-rapido')).toBe('/novidades/claro/app-rapido.webp');
    expect(printNovidadeUrl('dark', 'app-rapido')).toBe('/novidades/escuro/app-rapido.webp');
    const tela = readFileSync('src/components/frangometro/novidades.tsx', 'utf8');
    expect(tela).not.toContain('carregarPrintsNovidades');
    expect(tela).toContain('proxima={novidades[step + 1]}');
  });

  it('service worker cacheia só estático imutável, nunca página/API', () => {
    const sw = readFileSync('public/sw.js', 'utf8');
    expect(sw).toContain("frango-local-v1");
    expect(sw).toContain('(assets|exercises|novidades|rael|icons)');
    expect(sw).toContain('raw.githubusercontent.com');
    expect(sw).toContain("e.request.method !== 'GET'");
    const app = readFileSync('src/components/frangometro/app.tsx', 'utf8');
    expect(app).toContain('registrarCacheLocal()');
  });

  it('busca de exercícios usa índice pré-calculado e filtros memoizados', () => {
    const lib = readFileSync('src/components/frangometro/exercise-library.tsx', 'utf8');
    expect(lib).toContain('hayCache');
    expect(lib).toContain('const groups=useMemo');
    expect(lib).toContain('const equipments=useMemo');
  });

  it('código de barras consulta com cache local de 30 dias e dedupe', () => {
    const food = readFileSync('src/components/frangometro/packaged-food.tsx', 'utf8');
    expect(food).toContain('off-cache-v1');
    expect(food).toContain('offInflight');
    expect(food).toContain('lookupOff(c)');
  });
});
