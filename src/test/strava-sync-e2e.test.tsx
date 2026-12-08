import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { useEffect, useState } from 'react';

// Fluxo simulado de ponta a ponta do envio ao Strava: status da conexão → fila → exportação → selo/ação na tela.
const exportStrava = vi.fn();
let status = { strava: true, hevy: false, stravaWrite: true, stravaProblem: null as string | null, stravaScope: 'read,activity:read_all,activity:write' as string | null, stravaConfigured: true };
const startStrava = vi.fn(async () => ({ url: 'https://www.strava.com/oauth/authorize?scope=activity:write' }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (f: unknown) => f }));
vi.mock('@/lib/sports.functions', () => ({ sportsStatus: async () => status, exportStrava: (...a: unknown[]) => exportStrava(...a), startStrava: () => startStrava() }));
const now = Date.now();
const workout = { id: 'w1', origin: 'App', name: 'PULL A', start: now - 6000000, end: now - 1000, exercises: [{ id: 'x', sets: [{ kg: 50, reps: 10, done: true, type: '', rpe: 8 }], rest: 90, min: 8, max: 12, note: '' }] };
let store: unknown[] = [workout]; const listeners = new Set<() => void>();
const setStore = (u: unknown) => { store = typeof u === 'function' ? (u as (x: unknown[]) => unknown[])(store) : (u as unknown[]); listeners.forEach(l => l()); };
vi.mock('./../components/frangometro/complete-state', () => ({ useComplete: () => { const [, force] = useState(0); useEffect(() => { const l = () => force(n => n + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []); return { history: store, setHistory: setStore, customExercises: [] }; } }));
vi.mock('./../components/frangometro/cloud-provider', () => ({ useCloud: () => ({ session: { user: { id: 'u' } } }) }));
vi.mock('./../components/frangometro/local-state', () => ({ useLocalState: (_k: string, init: unknown) => useState(init) }));
vi.mock('./../components/frangometro/complete-data', () => ({ exercises: [] }));

import { StravaSyncProvider } from '@/components/frangometro/strava-sync';
import { StravaStatus } from '@/components/frangometro/strava-send';
const view = () => render(<StravaSyncProvider><StravaStatus workout={workout as never} /></StravaSyncProvider>);

beforeEach(() => { store = [workout]; exportStrava.mockReset(); startStrava.mockClear(); status = { ...status, stravaWrite: true, stravaProblem: null, stravaScope: 'read,activity:read_all,activity:write' }; });

describe('Strava ponta a ponta (simulado)', () => {
  it('com permissão de envio: o treino vai sozinho e o selo vira "enviado"', async () => {
    exportStrava.mockResolvedValue({ workoutIds: { w1: '999' }, alreadyThere: [], errors: [], error: null });
    view();
    await waitFor(() => expect(exportStrava).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('enviado'));
  });
  it('sem permissão activity:write: não fica "na fila"; diz o motivo e oferece Reconectar', async () => {
    status = { ...status, stravaWrite: false, stravaProblem: 'sem_permissao_envio', stravaScope: 'read,activity:read_all' };
    view();
    const badge = await screen.findByText(/sem permissão para enviar/);
    expect(badge).toBeTruthy(); expect(screen.getByRole('status').textContent).toContain('Reconectar Strava');
    expect(exportStrava).not.toHaveBeenCalled();
    Object.defineProperty(window, 'location', { configurable: true, value: { origin: 'http://localhost', href: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reconectar Strava' }));
    await waitFor(() => expect(startStrava).toHaveBeenCalledTimes(1));
  });
  it('falha do Strava aparece com o motivo e "Tentar de novo" reenvia na hora', async () => {
    exportStrava.mockResolvedValueOnce({ workoutIds: {}, alreadyThere: [], errors: ['Strava respondeu 401: token inválido'], error: null });
    view();
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('401'));
    exportStrava.mockResolvedValueOnce({ workoutIds: { w1: '1' }, alreadyThere: [], errors: [], error: null });
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('enviado'));
  });
});
