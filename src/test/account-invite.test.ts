import { describe, expect, it } from 'vitest';
import { INVITE_PAUSE_MS, shouldInviteAccount } from '@/components/frangometro/account-invite-rules';

describe('convite para criar conta', () => {
  const now = Date.UTC(2026, 11, 1);
  it('aparece só sem conta e depois de alguns registros', () => {
    expect(shouldInviteAccount({ signedIn: false, records: 3, dismissedAt: null, now })).toBe(true);
    expect(shouldInviteAccount({ signedIn: false, records: 2, dismissedAt: null, now })).toBe(false);
    expect(shouldInviteAccount({ signedIn: true, records: 50, dismissedAt: null, now })).toBe(false);
  });
  it('some por duas semanas depois de Agora não', () => {
    expect(shouldInviteAccount({ signedIn: false, records: 9, dismissedAt: now - 1000, now })).toBe(false);
    expect(shouldInviteAccount({ signedIn: false, records: 9, dismissedAt: now - INVITE_PAUSE_MS, now })).toBe(true);
  });
});
