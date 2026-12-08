import { createFileRoute, Link } from '@tanstack/react-router';
import { shareMeta } from '@/lib/share-meta';
import { useEffect, useState } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { safeNext, useCloud } from '@/components/frangometro/cloud-provider';
import { PageDeck } from '@/components/frangometro/page-deck';
import { passwordProblem } from '@/components/frangometro/account-security';

export const Route = createFileRoute('/auth')({
  head: () => ({
    meta: [
      { title: 'Entrar · Frangômetro' },
      { name: 'description', content: 'Entre para levar suas refeições, treinos e medidas para qualquer aparelho.' },
      { property: 'og:title', content: 'Entrar · Frangômetro' },
      { property: 'og:description', content: 'Suas anotações, em qualquer lugar. Sem cobrança, sem neura.' },
      { property: 'og:type', content: 'website' },
      ...shareMeta,
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { next?: string } => {
    const next = typeof search['next'] === 'string' ? search['next'] : undefined;
    return next ? { next } : {};
  },
  component: AuthPage,
});

function GoogleMark() {
  // Marca oficial do Google: as quatro cores e a forma não mudam.
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const { next } = Route.useSearch();
  const cloud = useCloud();
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  useEffect(() => {
    const target = safeNext(next ?? null);
    if (target) sessionStorage.setItem('frango-next', target);
  }, [next]);

  // O aparelho decide o modo claro/escuro igual ao app.
  useEffect(() => {
    try {
      const pref = JSON.parse(localStorage.getItem('frangometro:v2:theme') ?? '"auto"');
      const dark = pref === 'dark' || (pref !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.dataset['mode'] = dark ? 'dark' : 'light';
      document.documentElement.dataset['concept'] = 'electric';
    } catch { /* sem preferência: fica no claro */ }
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const problemPassword = mode === 'criar' ? passwordProblem(password) : null;
    if (problemPassword || (mode === 'criar' && !acceptedTerms)) {
      setError(problemPassword ?? 'Leia e aceite os termos para criar a conta.');
      return;
    }
    setBusy(true);
    const problem = mode === 'entrar'
      ? await cloud.signIn(email, password)
      : await cloud.signUp(email, password, name);
    setBusy(false);
    if (problem) {
      setError(problem);
      return;
    }
    if (mode === 'criar') {
      setNotice('Pronto. Abra seu e-mail e toque no link de confirmação para entrar.');
      setMode('entrar');
    }
  };

  const recover = async () => {
    if (!email) {
      setError('Escreva seu e-mail primeiro que a gente manda o link.');
      return;
    }
    setError('');
    setBusy(true);
    const problem = await cloud.resetPassword(email);
    setBusy(false);
    if (problem) {
      setError(problem);
      return;
    }
    setNotice('Se esse e-mail tiver conta, o link de troca de senha chega em instantes.');
  };

  return (
    <div className="electric-app e-auth">
      <header className="e-header">
        <Link to="/" className="e-wordmark">FRANGÔMETRO<span className="e-brand-dot">®</span></Link>
        <Button asChild variant="tool" size="touch"><Link to="/"><ArrowLeft />Voltar</Link></Button>
      </header>
      <main className="e-auth-main">
        <section className="e-auth-card"><PageDeck>
          <span className="e-label">{mode === 'entrar' ? 'BEM-VINDO DE VOLTA.' : 'ENTRE NO CLUBE.'}</span>
          <h1>{mode === 'entrar' ? 'Entrar.' : 'Criar conta.'}</h1>
          <p className="e-auth-sub">
            {mode === 'entrar'
              ? 'Suas anotações ficam salvas e te acompanham em qualquer aparelho.'
              : 'Crie sua conta e confirme seu e-mail para guardar suas anotações.'}
          </p>

          <Button type="button" variant="tool" size="touch" className="e-google" onClick={() => { setError(''); void cloud.signInWithGoogle(); }}>
            <GoogleMark />
            <span>Continuar com Google</span>
          </Button>

          <div className="e-auth-split"><span>ou com e-mail</span></div>

          <form className="e-auth-form" onSubmit={submit}>
            {mode === 'criar' && (
              <label className="e-field">
                <span>Como te chamar</span>
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Rael te chama do que você quiser" autoComplete="name" />
              </label>
            )}
            <label className="e-field">
              <span>E-mail</span>
              <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@email.com" autoComplete="email" />
            </label>
            <label className="e-field">
              <span>Senha</span>
              <input type="password" required minLength={mode === 'criar' ? 12 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'criar' ? 'mínimo 12 caracteres' : 'Sua senha'} autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'} />
            </label>
            {mode === 'criar' && <><p className="e-auth-note">Use uma frase longa e única. Senhas conhecidas em vazamentos são bloqueadas.</p><label className="c-checkbox"><input type="checkbox" required checked={acceptedTerms} onChange={e => setAcceptedTerms(e.target.checked)}/>Li e aceito os termos e a política de privacidade.</label></>}
            {error && <p className="e-auth-error" role="alert">{error}</p>}
            {notice && <p className="e-auth-ok" role="status">{notice}</p>}
            <Button type="submit" variant="app" size="touch" disabled={busy}>
              <Mail />{busy ? 'Segura aí…' : mode === 'entrar' ? 'Entrar' : 'Criar minha conta'}
            </Button>
          </form>

          <div className="e-auth-foot">
            <Button type="button" variant="tool" size="touch" onClick={() => { setMode(mode === 'entrar' ? 'criar' : 'entrar'); setError(''); setNotice(''); }}>
              {mode === 'entrar' ? 'Não tenho conta. Criar.' : 'Já tenho conta. Entrar.'}
            </Button>
            <Button type="button" variant="tool" size="touch" onClick={recover} disabled={busy}>Esqueci minha senha</Button>
          </div>
          <p className="e-auth-note">Dá para usar o app sem conta: os registros ficam só neste aparelho. Entrar serve para levar tudo junto.</p>
          <Button asChild variant="tool" size="touch"><Link to="/termos">Termos, privacidade e segurança da conta</Link></Button>
          <p className="e-auth-note">Ao continuar com Google, você aceita os termos. Em aparelho compartilhado, saia da conta ao terminar.</p>
        </PageDeck></section>
      </main>
      {cloud.syncState !== 'sem-conta' && <p className="e-auth-sync">Sincronia: {cloud.syncState}</p>}
    </div>
  );
}
