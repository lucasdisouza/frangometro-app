import { describe, expect, it } from 'vitest';
import { withTimeout } from '@/lib/with-timeout';

describe('withTimeout (abertura nunca trava)', () => {
  it('responde o valor quando chega a tempo', async () => {
    await expect(withTimeout(Promise.resolve('ok'), 1000, 'fallback')).resolves.toBe('ok');
  });
  it('cai no fallback quando a rede trava', async () => {
    await expect(withTimeout(new Promise<string>(() => {}), 20, 'fallback')).resolves.toBe('fallback');
  });
  it('cai no fallback quando rejeita, sem lançar', async () => {
    await expect(withTimeout(Promise.reject(new Error('rede')), 1000, 'fallback')).resolves.toBe('fallback');
  });
});
