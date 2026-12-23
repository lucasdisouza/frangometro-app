import { render, screen, cleanup, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { routeTree } from '@/routeTree.gen';

// Regressão 23/12: Hoje e Amigos caíam no error boundary no iPhone.
// Renderiza cada tela de verdade (jsdom) e exige que nenhuma caia no boundary.
const SESSION = { user: { id: 'u1' } };
vi.mock('@/components/frangometro/cloud-provider', () => ({
  CloudProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useCloud: () => ({
    generation: 0, authReady: true, syncState: 'em-dia',
    session: SESSION, email: 'lucas@teste.dev', accountName: 'Lucas',
    lastError: '', signInWithGoogle: vi.fn(), signOut: vi.fn(), syncNow: vi.fn(),
  }),
}));

class RO { observe() {} unobserve() {} disconnect() {} }
globalThis.ResizeObserver = RO as never;
if (!globalThis.IntersectionObserver) globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} } as never;
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

async function renderPath(path: string) {
  localStorage.setItem('frangometro:v2:onboarded', 'true');
  localStorage.setItem('frangometro:v2:consent', 'true');
  localStorage.setItem('frangometro:v2:novidades-vista', '"2026-12-23.3"');
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(<RouterProvider router={router} />);
  await act(async () => { await new Promise(r => setTimeout(r, 300)); });
  return screen.queryByText('Essa tela não carregou') !== null;
}

describe('todas as telas renderizam sem error boundary', () => {
  it.each(['/', '/comer', '/treino', '/evolucao', '/perfil', '/frangada', '/ofertas'])('renderiza %s', async (path) => {
    expect(await renderPath(path)).toBe(false);
  }, 60000);
});
