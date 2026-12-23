import { useCallback, useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Ban, Check, Flag, Search, Trash2, UserPlus, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCloud } from './cloud-provider';
import { useComplete } from './complete-state';
import { shareableWorkoutPost, sensitiveWarnings } from './social-rules';
import { CompetitionPanel } from './competition';
import { REACTION_KINDS, REACTION_LABELS } from '@/lib/social-store';
import { raelPostPhrase } from '@/lib/rael-phrases';
import {
  activateSocial, createSocialPost, deleteSocialIdentity, deleteSocialPost,
  getSocialState, reactSocial, reportSocial, searchSocialUser,
  socialFriendAction, updateSocialProfile,
} from '@/lib/social.functions';

type Person = { userId: string; username: string; displayName: string; bio: string; discoverable: boolean; paused: boolean };
type FeedPost = {
  id: string; authorId: string; kind: string; text: string; createdAt: string;
  author: Person; reactions: { counts: Record<string, number>; mine: string | null };
};
type SocialState = {
  profile: (Person & { shareWorkouts: boolean }) | null;
  friends: Person[]; incoming: Person[]; outgoing: Person[]; blocked: Person[]; feed: FeedPost[];
};

const REPORT_LABELS: Record<string, string> = {
  assedio: 'Assédio', spam: 'Spam', 'conteudo-inadequado': 'Conteúdo inadequado', outro: 'Outro',
};

export function SocialPanel() {
  const cloud = useCloud(); const c = useComplete();
  const [state, setState] = useState<SocialState | null>(null);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState(''); const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState(''); const [discoverable, setDiscoverable] = useState(false);
  const [adult, setAdult] = useState(false);
  const [search, setSearch] = useState(''); const [found, setFound] = useState<Person | null>(null);
  const [searched, setSearched] = useState(false);
  const [postText, setPostText] = useState('');
  const [raelPhraseIndex, setRaelPhraseIndex] = useState(0);
  const [reporting, setReporting] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setState(await getSocialState() as SocialState); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não consegui abrir o social agora.'); }
  }, []);
  useEffect(() => { if (cloud.session) void load(); }, [cloud.session, load]);
  useEffect(() => { if (cloud.accountName && !displayName) setDisplayName(cloud.accountName); }, [cloud.accountName, displayName]);

  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setError('');
    try { await fn(); after?.(); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não deu agora. Tente de novo.'); }
    finally { setBusy(false); }
  };

  if (!cloud.session) return <div className="ph-screen">
    <div className="social-explain">
      <strong>Amigos, feed e competição — só pra quem você aceitar</strong>
      <ol>
        <li>Você entra na conta e cria seu @.</li>
        <li>Amigo pede, você aceita. Sem aceite, ninguém vê nada seu.</li>
        <li>Vocês veem o feed um do outro e podem entrar na Frangada: grupos com desafios de constância.</li>
      </ol>
      <p>Precisa de conta pra isso. Sem conta, treino e dieta continuam iguais. Peso, dieta, carga e localização nunca aparecem pros amigos.</p>
    </div>
    <Button asChild variant="app" size="touch" className="e-wide"><Link to="/auth">Entrar ou criar conta</Link></Button>
  </div>;

  if (!state) return <div className="ph-screen">{error
    ? <><p role="alert" className="e-auth-error">{error}</p><Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => void load()}>Tentar de novo</Button></>
    : <p className="e-muted">Abrindo a granja…</p>}</div>;

  if (!state.profile) return <div className="ph-screen">
    <div className="social-explain">
      <strong>Como funciona</strong>
      <ol>
        <li><b>Cria seu @</b> aqui embaixo. É assim que amigo te acha.</li>
        <li><b>Amizade é mútua:</b> um pede, o outro aceita. Só então vocês veem o feed um do outro.</li>
        <li><b>Você posta quando quiser</b> — nada sai automático. Dá pra usar o treino de hoje com um toque.</li>
        <li><b>Na Frangada</b> (logo abaixo do feed) você cria grupo, convida por código e disputa desafio de constância.</li>
      </ol>
      <p>Sem algoritmo, sem plateia e sem feed público. Peso, dieta, carga e localização nunca aparecem. Pode pausar ou apagar o social quando quiser, sem tocar em treino e dieta.</p>
    </div>
    <label className="e-field">Seu @<input value={username} placeholder="ex.: frango.forte" autoCapitalize="none" onChange={e => setUsername(e.target.value)} /></label>
    <label className="e-field">Nome que aparece<input value={displayName} placeholder="Seu nome" onChange={e => setDisplayName(e.target.value)} /></label>
    <label className="e-field">Bio curta · opcional<input value={bio} maxLength={120} placeholder="Treinando sem pressa" onChange={e => setBio(e.target.value)} /></label>
    <label className="c-checkbox"><input type="checkbox" checked={discoverable} onChange={e => setDiscoverable(e.target.checked)} />Amigos podem me achar buscando meu @ exato</label>
    <label className="c-checkbox"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} />Tenho 18 anos ou mais e aceito participar do social</label>
    {error && <p role="alert" className="e-auth-error">{error}</p>}
    <Button variant="app" size="touch" className="e-wide" disabled={busy || !adult || username.trim().length < 3 || !displayName.trim()}
      onClick={() => void run(() => activateSocial({ data: { username, displayName, bio, discoverable, adult: true } }))}>
      <Users />Ativar meu perfil de amigos
    </Button>
  </div>;

  const me = state.profile;
  const todayWorkout = c.todayWorkouts[0];
  const workoutText = todayWorkout
    ? shareableWorkoutPost({ workoutName: todayWorkout.name, durationMin: todayWorkout.end ? (todayWorkout.end - todayWorkout.start) / 60000 : null, showDuration: true })
    : '';
  const warnings = sensitiveWarnings(postText);
  const friendAction = (targetUserId: string, action: 'pedir' | 'aceitar' | 'recusar' | 'desfazer' | 'bloquear' | 'desbloquear') =>
    void run(() => socialFriendAction({ data: { targetUserId, action } }), () => setFound(null));

  const personRow = (p: Person, actions: React.ReactNode) => <div className="social-person" key={p.userId}>
    <div><strong>{p.displayName}</strong><span>@{p.username}</span>{p.bio && <small>{p.bio}</small>}</div>
    <div className="social-actions">{actions}</div>
  </div>;

  return <div className="ph-screen social-panel">
    <div className="social-me"><strong>{me.displayName}</strong><span>@{me.username}</span>
      {me.paused && <small>Social pausado: ninguém vê seu feed.</small>}</div>
    {error && <p role="alert" className="e-auth-error">{error}</p>}

    {state.incoming.length > 0 && <section aria-label="Pedidos recebidos"><span className="e-label">PEDIDOS PRA VOCÊ</span>
      {state.incoming.map(p => personRow(p, <>
        <Button variant="app" size="touch" disabled={busy} onClick={() => friendAction(p.userId, 'aceitar')}><Check />Aceitar</Button>
        <Button variant="tool" size="touch" disabled={busy} onClick={() => friendAction(p.userId, 'recusar')}><X />Recusar</Button>
        <Button variant="tool" size="touch" disabled={busy} aria-label={`Bloquear @${p.username}`} onClick={() => friendAction(p.userId, 'bloquear')}><Ban /></Button>
      </>))}</section>}

    <section aria-label="Compartilhar">
      <span className="e-label">COMPARTILHAR COM AMIGOS</span>
      <p className="e-muted">Só seus amigos aceitos veem. Nada é postado automático: você escreve ou usa o treino de hoje e toca em postar.</p>
      <label className="e-field">Post<textarea value={postText} maxLength={280} placeholder="Treino feito, sofá derrotado." onChange={e => setPostText(e.target.value)} /></label>
      {workoutText && postText !== workoutText && <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => setPostText(workoutText)}>Usar meu treino de hoje: “{workoutText}”</Button>}
      <Button variant="tool" size="touch" className="e-wide e-outline"
        onClick={() => { setPostText(raelPostPhrase(raelPhraseIndex)); setRaelPhraseIndex(i => i + 1); }}>
        Pedir uma frase do Rael
      </Button>
      {warnings.length > 0 && <p className="social-warn" role="alert">Isso parece conter {warnings.join(', ')}. Seus amigos vão ver. Se postar de novo, vai assim mesmo.</p>}
      <Button variant="app" size="touch" className="e-wide" disabled={busy || !postText.trim() || me.paused}
        onClick={() => void run(() => createSocialPost({ data: { kind: postText === workoutText ? 'treino' : 'texto', text: postText, confirmSensitive: warnings.length > 0 } }), () => setPostText(''))}>
        Postar só para amigos
      </Button>
    </section>

    <section aria-label="Feed de amigos">
      <span className="e-label">FEED DE AMIGOS</span>
      {state.feed.length === 0 && <div className="social-explain"><p>{state.friends.length === 0
        ? 'Ainda sem amigos por aqui. Vai em “Buscar pelo @ exato” aqui embaixo, acha o @ da pessoa e manda o pedido. Quando ela aceitar, os posts dela aparecem aqui e os seus aparecem pra ela.'
        : 'Nenhum post ainda. O primeiro pode ser o seu, ali em cima: o sofá já está nervoso.'}</p></div>}
      {state.feed.map(post => <article className="social-post" key={post.id}>
        <header><strong>{post.author.displayName}</strong><span>@{post.author.username} · {new Date(post.createdAt).toLocaleDateString('pt-BR')}</span></header>
        <p>{post.text}</p>
        <div className="social-actions" role="group" aria-label="Reações">
          {REACTION_KINDS.map(kind => <Button key={kind} variant="tool" size="touch" disabled={busy}
            aria-pressed={post.reactions.mine === kind} data-active={post.reactions.mine === kind}
            onClick={() => void run(() => reactSocial({ data: { postId: post.id, kind } }))}>
            {REACTION_LABELS[kind]}{post.reactions.counts[kind] ? ` ${post.reactions.counts[kind]}` : ''}
          </Button>)}
          {post.authorId !== me.userId && <Button variant="tool" size="touch" disabled={busy} aria-label="Denunciar post" onClick={() => setReporting(reporting === post.id ? null : post.id)}><Flag /></Button>}
          {post.authorId === me.userId && <Button variant="tool" size="touch" disabled={busy} aria-label="Apagar meu post" onClick={() => void run(() => deleteSocialPost({ data: { postId: post.id } }))}><Trash2 /></Button>}
        </div>
        {reporting === post.id && <div className="social-actions" role="group" aria-label="Motivo da denúncia">
          {Object.entries(REPORT_LABELS).map(([category, label]) => <Button key={category} variant="tool" size="touch" disabled={busy}
            onClick={() => void run(() => reportSocial({ data: { targetKind: 'post', targetId: post.id, category: category as 'assedio' | 'spam' | 'conteudo-inadequado' | 'outro' } }), () => setReporting(null))}>{label}</Button>)}
        </div>}
      </article>)}
    </section>

    {!me.paused && <CompetitionPanel meId={me.userId} today={c.today} trainedToday={!!todayWorkout} />}

    <section aria-label="Amigos">
      <span className="e-label">AMIGOS ({state.friends.length})</span>
      {state.friends.map(p => personRow(p, <>
        <Button variant="tool" size="touch" disabled={busy} onClick={() => friendAction(p.userId, 'desfazer')}>Desfazer</Button>
        <Button variant="tool" size="touch" disabled={busy} aria-label={`Bloquear @${p.username}`} onClick={() => friendAction(p.userId, 'bloquear')}><Ban /></Button>
        <Button variant="tool" size="touch" disabled={busy} aria-label={`Denunciar @${p.username}`}
          onClick={() => void run(() => reportSocial({ data: { targetKind: 'perfil', targetId: p.userId, category: 'outro' } }))}><Flag /></Button>
      </>))}
      {state.outgoing.map(p => personRow(p, <>
        <span className="e-muted">Pedido enviado</span>
        <Button variant="tool" size="touch" disabled={busy} onClick={() => friendAction(p.userId, 'desfazer')}>Cancelar</Button>
      </>))}
    </section>

    <section aria-label="Buscar amigo">
      <span className="e-label">BUSCAR PELO @ EXATO</span>
      <label className="e-field">@ do amigo<input value={search} autoCapitalize="none" placeholder="ex.: frango.forte" onChange={e => { setSearch(e.target.value); setSearched(false); setFound(null); }} /></label>
      <Button variant="tool" size="touch" className="e-wide e-outline" disabled={busy || search.trim().length < 3}
        onClick={() => void run(async () => { const r = await searchSocialUser({ data: { username: search } }); setFound(r.person as Person | null); setSearched(true); })}>
        <Search />Buscar
      </Button>
      {searched && !found && <p className="social-warn" role="alert">Não achei esse @. Confere a escrita: a busca é pelo @ exato, e a pessoa precisa ter ativado o social e ligado “podem me achar pelo @”.</p>}
      {found && personRow(found, <Button variant="app" size="touch" disabled={busy} onClick={() => friendAction(found.userId, 'pedir')}><UserPlus />Pedir amizade</Button>)}
    </section>

    {state.blocked.length > 0 && <section aria-label="Bloqueados">
      <span className="e-label">BLOQUEADOS</span>
      {state.blocked.map(p => personRow(p, <Button variant="tool" size="touch" disabled={busy} onClick={() => friendAction(p.userId, 'desbloquear')}>Desbloquear</Button>))}
    </section>}

    <section aria-label="Meu perfil social">
      <span className="e-label">MEU PERFIL SOCIAL</span>
      <label className="e-field">Nome que aparece<input value={displayName || me.displayName} maxLength={40} onChange={e => setDisplayName(e.target.value)} /></label>
      <label className="e-field">Bio curta<input value={bio || me.bio} maxLength={120} onChange={e => setBio(e.target.value)} /></label>
      <label className="c-checkbox"><input type="checkbox" checked={me.discoverable} disabled={busy}
        onChange={e => void run(() => updateSocialProfile({ data: { displayName: displayName || me.displayName, bio: bio || me.bio, discoverable: e.target.checked, shareWorkouts: me.shareWorkouts, paused: me.paused } }))} />
        Amigos podem me achar buscando meu @ exato</label>
      <label className="c-checkbox"><input type="checkbox" checked={me.paused} disabled={busy}
        onChange={e => void run(() => updateSocialProfile({ data: { displayName: displayName || me.displayName, bio: bio || me.bio, discoverable: me.discoverable, shareWorkouts: me.shareWorkouts, paused: e.target.checked } }))} />
        Pausar social (some do feed dos amigos)</label>
      <Button variant="tool" size="touch" className="e-wide e-outline" disabled={busy}
        onClick={() => void run(() => updateSocialProfile({ data: { displayName: displayName || me.displayName, bio: bio || me.bio, discoverable: me.discoverable, shareWorkouts: me.shareWorkouts, paused: me.paused } }))}>
        Salvar nome e bio
      </Button>
      <Button variant="tool" size="touch" className="e-wide e-outline" disabled={busy}
        onClick={() => { if (window.confirm('Apagar seu perfil social, posts e amizades? Treino e dieta ficam.')) void run(() => deleteSocialIdentity()); }}>
        <Trash2 />Apagar meu social
      </Button>
    </section>
  </div>;
}
