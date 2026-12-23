import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isChunkLoadError, shouldAutoReload } from '@/lib/chunk-error';

// Home caiu em "Essa tela não carregou" no iPhone (23/12) depois de vários deploys:
// HTML em cache apontando pra chunk apagado. Chunk velho recarrega 1x; overlay
// quebrado não derruba a tela; HTML revalida sempre.
describe('chunk velho não trava a home', () => {
  it('reconhece os erros de import dinâmico dos navegadores', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/onboarding-abc.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Loading chunk 42 failed'))).toBe(true);
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });
  it('recarrega no máximo 1x por minuto', () => {
    expect(shouldAutoReload(null, 100_000)).toBe(true);
    expect(shouldAutoReload(90_000, 100_000)).toBe(false);
    expect(shouldAutoReload(10_000, 100_000)).toBe(true);
  });
  it('overlays da home ficam isolados e HTML revalida', () => {
    const app = readFileSync('src/components/frangometro/app.tsx', 'utf8');
    expect(app).toContain('<SilentBoundary><Novidades/></SilentBoundary>');
    const server = readFileSync('src/server.ts', 'utf8');
    expect(server).toContain('headers.set("Cache-Control", "no-cache")');
  });
});
