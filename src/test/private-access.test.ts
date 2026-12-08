import { describe, expect, it } from 'vitest';
import { isPrivateUser, parseAllowList } from '@/lib/private-access';

describe('private-access', () => {
  it('lista vazia ou ausente recusa todos', () => {
    expect(isPrivateUser({ id: 'a', email: 'a@x.com' }, '')).toBe(false);
    expect(isPrivateUser({ id: 'a', email: 'a@x.com' }, undefined)).toBe(false);
  });
  it('aceita por e-mail ou id, sem diferenciar maiúsculas', () => {
    expect(isPrivateUser({ id: 'u1', email: 'Dono@X.com' }, ' dono@x.com , u9 ')).toBe(true);
    expect(isPrivateUser({ id: 'U9', email: 'z@x.com' }, 'dono@x.com,u9')).toBe(true);
  });
  it('outro usuário é recusado; id/e-mail vazios nunca casam', () => {
    expect(isPrivateUser({ id: 'u2', email: 'outro@x.com' }, 'dono@x.com,u9')).toBe(false);
    expect(isPrivateUser({ id: '', email: '' }, 'dono@x.com,')).toBe(false);
    expect(parseAllowList('a, ,b;c')).toEqual(['a', 'b', 'c']);
  });
});
