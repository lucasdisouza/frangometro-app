// Login com Google: opções de saída e leitura do que volta na URL.

/** Sempre deixa escolher a conta do Google, em vez de entrar direto na última. */
export function googleSignInOptions(origin: string) {
  return { provider: 'google' as const, options: { redirectTo: origin, queryParams: { prompt: 'select_account' } } };
}

export type OAuthReturn =
  | { kind: 'none' }
  | { kind: 'tokens'; accessToken: string; refreshToken: string }
  | { kind: 'error'; message: string };

/** Lê tokens ou erro que o retorno do OAuth deixa no hash (#...) ou na query (?...). */
export function readOAuthReturn(hash: string, search: string): OAuthReturn {
  const params = new URLSearchParams(search.replace(/^\?/, ''));
  new URLSearchParams(hash.replace(/^#/, '')).forEach((value, key) => params.set(key, value));
  const error = params.get('error_description') || params.get('error');
  if (error) return { kind: 'error', message: error };
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (accessToken && refreshToken) return { kind: 'tokens', accessToken, refreshToken };
  return { kind: 'none' };
}
