import { beforeEach, describe, expect, it } from 'vitest';
import { ACCOUNT_OWNER_KEY, passwordProblem, prepareAccountStorage, safeAccountPath } from '@/components/frangometro/account-security';

describe('account security rules', () => {
  beforeEach(() => localStorage.clear());
  it('requires 12 characters for new passwords but accepts long phrases', () => {
    expect(passwordProblem('12345678901')).not.toBeNull();
    expect(passwordProblem('123456789012')).toBeNull();
  });
  it('blocks external and encoded redirect tricks', () => {
    for (const path of ['//evil.example', '/%5cevil.example', '/%2f%2fevil.example', '/\nevil.example', '/%00', '/%zz']) expect(safeAccountPath(path)).toBeNull();
    expect(safeAccountPath('/comer?dia=hoje')).toBe('/comer?dia=hoje');
  });
  it('clears previous account records on account switch, not unrelated site data', () => {
    localStorage.setItem(ACCOUNT_OWNER_KEY, 'account-a');
    localStorage.setItem('frangometro:v2:water', '8');
    localStorage.setItem('unrelated', 'keep');
    expect(prepareAccountStorage(localStorage, 'account-b')).toBe(true);
    expect(localStorage.getItem('frangometro:v2:water')).toBeNull();
    expect(localStorage.getItem('unrelated')).toBe('keep');
    expect(localStorage.getItem(ACCOUNT_OWNER_KEY)).toBe('account-b');
  });
  it('clears account data at sign-out and preserves same-account reloads', () => {
    prepareAccountStorage(localStorage, 'account-a');
    localStorage.setItem('frangometro:v2:water', '8');
    localStorage.setItem('frangometro:rael-local:messages', '[{"private":true}]');
    prepareAccountStorage(localStorage, 'account-a');
    expect(localStorage.getItem('frangometro:v2:water')).toBe('8');
    prepareAccountStorage(localStorage, null);
    expect(localStorage.getItem('frangometro:v2:water')).toBeNull();
    expect(localStorage.getItem('frangometro:rael-local:messages')).toBeNull();
  });
  it('preserves guest records when first linking an account', () => {
    localStorage.setItem('frangometro:v2:water', '3');
    prepareAccountStorage(localStorage, 'first-account');
    expect(localStorage.getItem('frangometro:v2:water')).toBe('3');
  });
  it('explicit sign-out clears the account records', () => {
    localStorage.setItem(ACCOUNT_OWNER_KEY, 'some-account');
    localStorage.setItem('frangometro:v2:records', '[{"private":true}]');
    expect(prepareAccountStorage(localStorage, null)).toBe(true);
    expect(localStorage.getItem('frangometro:v2:records')).toBeNull();
  });
  it('same account signing back in keeps the records kept after an involuntary session loss', () => {
    localStorage.setItem(ACCOUNT_OWNER_KEY, 'account-a');
    localStorage.setItem('frangometro:v2:records', '[{"kept":true}]');
    expect(prepareAccountStorage(localStorage, 'account-a')).toBe(false);
    expect(localStorage.getItem('frangometro:v2:records')).toBe('[{"kept":true}]');
    expect(prepareAccountStorage(localStorage, 'account-b')).toBe(true);
    expect(localStorage.getItem('frangometro:v2:records')).toBeNull();
  });
});