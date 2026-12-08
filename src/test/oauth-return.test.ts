import { describe, expect, it } from 'vitest';
import { googleSignInOptions, readOAuthReturn } from '@/lib/oauth-return';

describe('login com Google', () => {
  it('sempre pede a escolha da conta', () => {
    const o = googleSignInOptions('https://frangometro.lovable.app');
    expect(o.provider).toBe('google');
    expect(o.options.queryParams.prompt).toBe('select_account');
    expect(o.options.redirectTo).toBe('https://frangometro.lovable.app');
  });

  it('lê tokens no hash', () => {
    expect(readOAuthReturn('#access_token=a&refresh_token=r&expires_in=3600', '')).toEqual({ kind: 'tokens', accessToken: 'a', refreshToken: 'r' });
  });

  it('lê tokens na query', () => {
    expect(readOAuthReturn('', '?access_token=a&refresh_token=r')).toEqual({ kind: 'tokens', accessToken: 'a', refreshToken: 'r' });
  });

  it('lê erro do retorno', () => {
    expect(readOAuthReturn('#error=access_denied&error_description=Negado', '')).toEqual({ kind: 'error', message: 'Negado' });
    expect(readOAuthReturn('', '?error=server_error')).toEqual({ kind: 'error', message: 'server_error' });
  });

  it('ignora URL comum', () => {
    expect(readOAuthReturn('#objetivos', '?dia=1')).toEqual({ kind: 'none' });
    expect(readOAuthReturn('#access_token=a', '')).toEqual({ kind: 'none' });
  });
});
