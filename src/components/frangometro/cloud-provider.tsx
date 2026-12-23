// Sessão + sincronia. Mantém o app utilizável sem conta: sem sessão, tudo fica
// só no aparelho; com sessão, os registros sobem e descem do Lovable Cloud.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { googleSignInOptions, readOAuthReturn } from '@/lib/oauth-return';
import { SYNC_KEYS,pullFromCloud, pushToCloud } from './cloud-sync';
import { clearUnsynced, readUnsynced } from './sync-merge';
import { passwordProblem, prepareAccountStorage, safeAccountPath } from './account-security';
import { withTimeout } from '@/lib/with-timeout';

type SyncState = 'sem-conta' | 'buscando' | 'em-dia' | 'enviando' | 'erro';

type CloudValue = {
  session: Session | null;
  authReady: boolean;
  syncState: SyncState;
  lastError: string;
  generation: number;
  email: string;
  accountName: string;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, name: string) => Promise<string | null>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
};

const Context = createContext<CloudValue | null>(null);

// Só caminhos do próprio app, nunca um endereço de fora.
export function safeNext(value: string | null) {
  return safeAccountPath(value);
}

export function CloudProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('sem-conta');
  const [lastError, setLastError] = useState('');
  const [generation, setGeneration] = useState(0);
  const pending = useRef<Set<string>>(new Set());
  const timer = useRef<number | undefined>(undefined);
  const activeOwner = useRef<string | null>(null);
  const userId = session?.user.id ?? '';

  useEffect(() => {
    let alive = true;
    let revision = 0;
    const verify = async () => {
      const current = ++revision;
      // Rede travada não segura a abertura: sem resposta em 8s, entra com o que
      // está no aparelho (sessão local) e a verificação tenta de novo depois.
      const checked = await withTimeout((async () => {
        const { data: verified, error } = await supabase.auth.getUser();
        const { data } = await supabase.auth.getSession();
        return { verified, error, data };
      })(), 8000, null);
      if (!checked) { if (alive && current === revision) setAuthReady(true); return; }
      const { verified, error, data } = checked;
      if (!alive || current !== revision) return;
      const next = !error && verified.user?.id === data.session?.user.id ? data.session : null;
      const owner = next?.user.id ?? null;
      if (owner !== activeOwner.current) {
        window.clearTimeout(timer.current);
        pending.current.clear();
        queryClient.clear();
        // Sessão perdida sem o dono pedir (rede, token vencido): os dados deste aparelho ficam. Só trocar de conta ou "Sair" limpa.
        if (owner && prepareAccountStorage(localStorage, owner)) setGeneration(v => v + 1);
        activeOwner.current = owner;
        setSyncState(owner ? 'buscando' : 'sem-conta');
      }
      setSession(next);
      setAuthReady(true);
    };
    // Volta do Google: grava a sessão que veio na URL (ou mostra o erro) antes de verificar.
    const back = readOAuthReturn(window.location.hash, window.location.search);
    const finishReturn = async () => {
      if (back.kind === 'tokens') {
        const { error } = await supabase.auth.setSession({ access_token: back.accessToken, refresh_token: back.refreshToken });
        if (error) setLastError('Não deu para entrar com o Google. Tente de novo.');
      } else if (back.kind === 'error') {
        setLastError('O Google não concluiu a entrada. Tente de novo.');
      }
      // Link de recuperação: a tela /reset-password monta depois do hash ser
      // limpo; guarda a marca para ela saber que o link era de recuperação.
      if (new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery') {
        try { sessionStorage.setItem('frangometro:recovery', '1'); } catch { /* sem storage: hash ainda pode estar lá */ }
      }
      if (back.kind !== 'none') window.history.replaceState(null, '', window.location.pathname);
      await verify();
    };
    void finishReturn();
    const listener = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        ++revision;
        activeOwner.current = null;
        pending.current.clear();
        window.clearTimeout(timer.current);
        queryClient.clear();
        // Não limpa aqui: este evento também vem de sessão vencida/falha de rede. "Sair da conta" (signOut) é quem limpa.
        setSession(null);
        setGeneration(v => v + 1);
        setSyncState('sem-conta');
        setAuthReady(true);
        return;
      }
      // Defer Auth calls outside the auth listener's internal lock.
      window.setTimeout(() => { if (alive) void verify(); }, 0);
    });
    return () => {
      alive = false;
      listener.data.subscription.unsubscribe();
    };
  }, [queryClient]);

  // Sessão nova: puxa tudo antes de deixar a tela usar os dados.
  useEffect(() => {
    if (!session) {
      setSyncState('sem-conta');
      return;
    }
    let cancelled = false;
    setSyncState('buscando');
    // Quem veio de um link de consentimento ou de uma tela protegida volta pra lá
    // depois que os dados estiverem no aparelho.
    const goToTarget = () => {
      const target = safeNext(sessionStorage.getItem('frango-next'));
      sessionStorage.removeItem('frango-next');
      if (target) navigate({ to: target as never, replace: true });
    };
    // Busca travada/rejeitada não deixa a tela na abertura pra sempre: em 12s
    // (ou no erro) o app abre com os registros do aparelho e avisa o erro.
    withTimeout(pullFromCloud(userId, () => !cancelled && activeOwner.current === userId), 12000,
      { ok: false, wrote: 0, error: 'A busca demorou demais. Seus registros do aparelho estão aqui; tento de novo depois.' }).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setLastError(result.error ?? 'Não deu para buscar seus registros.');
        setSyncState('erro');
        goToTarget();
        return;
      }
      setLastError('');
      setGeneration((value) => value + 1);
      setSyncState('em-dia');
      goToTarget();
      // Sobe o que estava só no aparelho (já juntado com a conta na busca).
      const waiting = [...readUnsynced(localStorage)].filter(key => SYNC_KEYS.includes(key));
      if (waiting.length) void pushToCloud(userId, waiting).then((pushed) => {
        if (cancelled || activeOwner.current !== userId) return;
        clearUnsynced(localStorage, pushed.pushedKeys);
        if (!pushed.ok) { setLastError(pushed.error ?? 'Seus registros não subiram.'); setSyncState('erro'); }
      });
    });
    return () => { cancelled = true; };
  }, [userId, navigate]);

  const flush = useCallback(async () => {
    const keys = [...new Set([...pending.current, ...readUnsynced(localStorage)])].filter(key => SYNC_KEYS.includes(key));
    pending.current.clear();
    if (!keys.length || !userId || activeOwner.current !== userId) return;
    setSyncState('enviando');
    const result = await pushToCloud(userId, keys);
    if (activeOwner.current !== userId) return;
    clearUnsynced(localStorage, result.pushedKeys);
    if (!result.ok) {
      keys.filter(key => !result.pushedKeys.includes(key)).forEach(key => pending.current.add(key));
      setLastError(result.error ?? 'Seus registros não subiram.');
      setSyncState('erro');
      return;
    }
    setLastError('');
    setSyncState('em-dia');
  }, [userId]);

  // Toda anotação local entra na fila e sobe junto, um segundo depois.
  useEffect(() => {
    if (!userId || syncState === 'buscando') return;
    const onChange = (event: Event) => {
      const key = (event as CustomEvent<{ key: string }>).detail?.key;
      if (!key || !SYNC_KEYS.includes(key)) return;
      pending.current.add(key);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => { void flush(); }, 1200);
    };
    window.addEventListener('frango-doc-changed', onChange);
    return () => {
      window.removeEventListener('frango-doc-changed', onChange);
      window.clearTimeout(timer.current);
    };
  }, [userId, flush, syncState]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? 'Não foi possível entrar. Confira e-mail e senha, confirme seu e-mail ou tente novamente mais tarde.' : null;
  }, []);

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    const problem = passwordProblem(password);
    if (problem) return problem;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name }, emailRedirectTo: window.location.origin },
    });
    return error ? 'Não foi possível criar a conta. Use uma senha única e tente novamente; se já tiver conta, use a recuperação.' : null;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth(googleSignInOptions(window.location.origin));
    if (error) setLastError(error.message);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return error ? 'Não foi possível enviar o pedido agora. Aguarde e tente novamente.' : null;
  }, []);

  const signOut = useCallback(async () => {
    window.clearTimeout(timer.current);
    pending.current.clear();
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) { setLastError('Não foi possível encerrar a sessão. Tente novamente.'); return; }
    prepareAccountStorage(localStorage, null);
    activeOwner.current = null;
    setGeneration(v => v + 1);
    pending.current.clear();
    setSession(null);
    setSyncState('sem-conta');
    navigate({ to: '/auth', replace: true });
  }, [navigate, queryClient]);

  const syncNow = useCallback(async () => {
    if (!userId || syncState === 'buscando' || activeOwner.current !== userId) return;
    const keys = [...new Set([...pending.current, ...SYNC_KEYS])];
    pending.current.clear();
    const result = await pushToCloud(userId, keys);
    if (activeOwner.current !== userId) return;
    clearUnsynced(localStorage, result.pushedKeys);
    if (!result.ok) {
      setLastError(result.error ?? 'Seus registros não subiram.');
      setSyncState('erro');
      return;
    }
    // "Sincronizar agora" confere tudo, não só o que mudou.
    const pulled = await pullFromCloud(userId, () => activeOwner.current === userId, { full: true });
    if (activeOwner.current !== userId) return;
    if (!pulled.ok) { setLastError('Não foi possível buscar os registros.'); setSyncState('erro'); return; }
    if (pulled.ok) setGeneration((value) => value + 1);
    setSyncState('em-dia');
  }, [userId, syncState]);

  const value = useMemo<CloudValue>(() => ({
    session, authReady, syncState, lastError, generation,
    email: session?.user.email ?? '',
    accountName: String(session?.user.user_metadata?.['full_name'] ?? session?.user.user_metadata?.['name'] ?? ''),
    signIn, signUp, signInWithGoogle, resetPassword, signOut, syncNow,
  }), [session, authReady, syncState, lastError, generation, signIn, signUp, signInWithGoogle, resetPassword, signOut, syncNow]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useCloud() {
  const value = useContext(Context);
  if (!value) throw new Error('CloudProvider required');
  return value;
}
