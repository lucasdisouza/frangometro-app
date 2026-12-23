import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { shareMeta } from '@/lib/share-meta';
import { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { PageDeck } from '@/components/frangometro/page-deck';
import { passwordProblem } from '@/components/frangometro/account-security';

export const Route = createFileRoute('/reset-password')({
  head: () => ({
    meta: [
      { title: 'Trocar senha · Frangômetro' },
      { name: 'description', content: 'Defina uma senha nova para voltar às suas anotações.' },
      { property: 'og:title', content: 'Trocar senha · Frangômetro' },
      { property: 'og:description', content: 'Escolha uma senha nova e siga o dia.' },
      { property: 'og:type', content: 'website' },
      ...shareMeta,
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [recoveryAllowed, setRecoveryAllowed] = useState(false);

  // O link de recuperação chega com type=recovery no endereço.
  useEffect(() => {
    let alive = true;
    const hash = window.location.hash || '';
    let flagged = false;
    try { flagged = sessionStorage.getItem('frangometro:recovery') === '1'; } catch { flagged = false; }
    const isRecovery = flagged || new URLSearchParams(hash.slice(1)).get('type') === 'recovery';
    const listener = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') window.setTimeout(() => { if (alive) void validate(); }, 0);
    });
    async function validate() {
      const { data, error: authError } = await supabase.auth.getUser();
      if (!alive) return;
      setReady(true);
      setRecoveryAllowed(Boolean(data.user && !authError));
      setError(data.user && !authError ? '' : 'O link venceu. Peça outro para trocar a senha.');
    }
    if (!isRecovery) {
      setError('Esse link não é de recuperação. Peça um novo em "Esqueci minha senha".');
      setReady(true);
    } else {
      void validate();
    }
    return () => { alive = false; listener.data.subscription.unsubscribe(); };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!recoveryAllowed || busy) return;
    setError('');
    const problem = passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError('Não foi possível trocar a senha. Use uma senha única ou solicite um novo link.');
      return;
    }
    try { sessionStorage.removeItem('frangometro:recovery'); } catch { /* ok */ }
    setNotice('Senha nova no lugar. Já pode entrar.');
    await supabase.auth.signOut();
    navigate({ to: '/auth', replace: true });
  };

  return (
    <div className="electric-app e-auth">
      <header className="e-header">
        <Link to="/" className="e-wordmark">FRANGÔMETRO<span className="e-brand-dot">®</span></Link>
        <Button asChild variant="tool" size="touch"><Link to="/auth"><ArrowLeft />Voltar</Link></Button>
      </header>
      <main className="e-auth-main">
        <section className="e-auth-card"><PageDeck>
          <span className="e-label">SENHA NOVA.</span>
          <h1>Trocar senha.</h1>
          <p className="e-auth-sub">Escolha uma que você lembre sem anotar em post-it.</p>
          {!ready && <p className="e-auth-ok" role="status">Conferindo o link…</p>}
          {ready && recoveryAllowed && !notice && (
            <form className="e-auth-form" onSubmit={submit}>
              <label className="e-field">
                <span>Senha nova</span>
                <input type="password" required minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="mínimo 12 caracteres" autoComplete="new-password" />
              </label>
              {error && <p className="e-auth-error" role="alert">{error}</p>}
              <Button type="submit" variant="app" size="touch" disabled={busy}>
                <KeyRound />{busy ? 'Salvando…' : 'Salvar senha nova'}
              </Button>
            </form>
          )}
          {notice && <p className="e-auth-ok" role="status">{notice}</p>}
          {error && !recoveryAllowed && <p className="e-auth-error" role="alert">{error}</p>}
        </PageDeck></section>
      </main>
    </div>
  );
}
