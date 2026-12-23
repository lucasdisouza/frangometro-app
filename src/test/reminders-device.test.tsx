import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const fSub = vi.fn(async () => ({ ok: true }));
let list: { id: string; label: string; endpoint: string }[] = [];
vi.mock('@tanstack/react-start', () => ({ useServerFn: (f: unknown) => f }));
vi.mock('./../components/frangometro/cloud-provider', () => ({ useCloud: () => ({ session: { user: { id: 'u' } } }) }));
vi.mock('./../components/frangometro/complete-state', () => ({ useComplete: () => ({ plannedFor: () => 'rest', today: '2026-11-16' }) }));
vi.mock('./../components/frangometro/journal-state', () => ({ useJournal: () => ({ slots: [{ id: 'lunch', name: 'Almoço', time: '12:30' }] }) }));
vi.mock('@/lib/reminders.functions', () => ({
  getPrefs: async () => null, savePrefs: async () => ({ ok: true }), getVapidPublicKey: async () => ({ publicKey: 'k' }),
  listDevices: async () => list, saveSubscription: (...a: unknown[]) => (fSub as unknown as (...x: unknown[]) => Promise<unknown>)(...a),
  deleteDevice: async () => ({ ok: true }), sendTest: async () => ({ sent: 1, failed: 0, message: 'ok' }),
}));
let endpoint: string | null = null;
vi.mock('./../components/frangometro/push-client', () => ({
  isIOS: () => true, isStandalone: () => true, isAndroid: () => false, pushSupported: () => true, swAllowed: () => true,
  currentEndpoint: async () => endpoint, subscribe: async () => ({ endpoint: 'e2', p256dh: 'p', auth: 'a' }),
}));

import { RemindersSettings } from '@/components/frangometro/reminders-settings';

beforeEach(() => {
  fSub.mockClear(); list = []; endpoint = null;
  (globalThis as unknown as { Notification: unknown }).Notification = { permission: 'granted', requestPermission: async () => 'granted' };
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => ({ pushManager: { getSubscription: async () => ({ toJSON: () => ({ endpoint: 'e1', keys: { p256dh: 'p', auth: 'a' } }) }) } }) } });
});

describe('tela de notificações: este aparelho', () => {
  it('sem inscrição mostra o botão Ativar aparelho', async () => {
    render(<RemindersSettings />);
    expect((await screen.findByRole('button', { name: 'Ativar aparelho' })).textContent).toBe('Ativar');
  });
  it('com inscrição local mas banco vazio (caso do print) reconecta sozinho e nunca diz ATIVO antes de salvar', async () => {
    endpoint = 'e1';
    render(<RemindersSettings />);
    await waitFor(() => expect(fSub).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Ativas')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ativar aparelho' })).toBeTruthy();
  });
  it('inscrição salva mostra ATIVO e botão Testar envia push de teste', async () => {
    endpoint = 'e1'; list = [{ id: 'i', label: 'iPhone', endpoint: 'e1' }];
    render(<RemindersSettings />);
    expect(await screen.findByText('Ativas')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Enviar notificação de teste' }));
    expect(await screen.findByText(/Teste enviado/)).toBeTruthy();
    expect(fSub).not.toHaveBeenCalled();
  });
});
