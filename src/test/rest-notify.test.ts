import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/rest-timer.functions', () => ({
  scheduleRestPush: vi.fn(async () => ({ ok: true, queued: true, devices: 1 })),
  cancelRestPush: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/lib/reminders.functions', () => ({
  getVapidPublicKey: vi.fn(async () => ({ publicKey: 'x' })),
  saveSubscription: vi.fn(async () => ({ ok: true })),
}));

import { scheduleRestNotification } from '../components/frangometro/rest-notify';

const vibrate = vi.fn(() => true);
const notificationCtor = vi.fn();

function setVisibility(value: string) {
  Object.defineProperty(document, 'visibilityState', { value, configurable: true });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-15T18:15:00-03:00'));
  vibrate.mockClear(); notificationCtor.mockClear();
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  class FakeNotification { static permission = 'granted'; constructor(...args: unknown[]) { notificationCtor(...args); } }
  vi.stubGlobal('Notification', FakeNotification);
  setVisibility('visible');
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('aviso local do fim do descanso', () => {
  it('vibra ao zerar, uma vez só mesmo agendado por duas telas', () => {
    const until = Date.now() + 90_000;
    scheduleRestNotification(until, { sound: false, vibration: true });
    scheduleRestNotification(until, { sound: false, vibration: true });
    vi.advanceTimersByTime(89_000);
    expect(vibrate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2_000);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('pular o descanso antes de zerar cancela o aviso', () => {
    const until = Date.now() + 60_000;
    const cancel = scheduleRestNotification(until, { sound: false, vibration: true });
    cancel();
    vi.advanceTimersByTime(120_000);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('limpeza depois do vencimento dispara o aviso (tela zerou o restUntil no mesmo instante)', () => {
    const until = Date.now() + 30_000;
    const cancel = scheduleRestNotification(until, { sound: false, vibration: true });
    vi.setSystemTime(until + 500);
    cancel();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('com a tela escondida mostra notificação do sistema com a tag do descanso', async () => {
    setVisibility('hidden');
    const until = Date.now() + 45_000;
    scheduleRestNotification(until, { sound: false, vibration: true });
    await vi.advanceTimersByTimeAsync(46_000);
    expect(notificationCtor).toHaveBeenCalledTimes(1);
    expect(notificationCtor.mock.calls[0]?.[1]).toMatchObject({ tag: 'frangometro-descanso' });
  });

  it('com a tela visível não mostra notificação do sistema', async () => {
    const until = Date.now() + 20_000;
    scheduleRestNotification(until, { sound: false, vibration: true });
    await vi.advanceTimersByTimeAsync(21_000);
    expect(notificationCtor).not.toHaveBeenCalled();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});
