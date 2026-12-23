import { describe, expect, it, vi } from 'vitest';
import {
  cachedLoad, invalidateCache, peekCache, putCache,
} from '@/lib/granja-loja-cache';

// Granja/Loja demorando (23/12): voltar pra aba não refaz consulta dentro
// da validade, pedidos simultâneos viram um só e ação força atualização.
describe('cache curto da Granja e da Loja', () => {
  it('dentro da validade devolve cache sem chamar a rede de novo', async () => {
    const loader = vi.fn(async () => 'pronto');
    await expect(cachedLoad('teste:ttl', 60_000, loader)).resolves.toBe('pronto');
    await expect(cachedLoad('teste:ttl', 60_000, loader)).resolves.toBe('pronto');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('pedidos simultâneos compartilham a mesma busca', async () => {
    let release!: (value: string) => void;
    const loader = vi.fn(() => new Promise<string>(resolve => { release = resolve; }));
    const a = cachedLoad('teste:dedupe', 60_000, loader);
    const b = cachedLoad('teste:dedupe', 60_000, loader);
    release('uma vez');
    await expect(Promise.all([a, b])).resolves.toEqual(['uma vez', 'uma vez']);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('force ignora validade e invalidate limpa por prefixo', async () => {
    putCache('social:u1:2026-12-23', 'velho');
    const loader = vi.fn(async () => 'novo');
    await expect(cachedLoad('social:u1:2026-12-23', 60_000, loader, true)).resolves.toBe('novo');
    expect(peekCache('social:u1:2026-12-23')).toBe('novo');
    invalidateCache('social:u1:');
    expect(peekCache('social:u1:2026-12-23')).toBeNull();
  });
});
