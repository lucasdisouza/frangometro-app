import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Ban, BellRing, Camera, Check, Ellipsis, Flag, Link2, QrCode, Search, Share2, Trash2, UserPlus, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCloud } from './cloud-provider';
import { useComplete } from './complete-state';
import { shareableWorkoutPost, sensitiveWarnings } from './social-rules';
import { CompetitionPanel } from './competition';
import { FRIEND_REQUEST_REFRESH_EVENT } from './friend-request-notice';
import type { FrangadaView } from './frangada-rules';
import { uploadAvatarPhoto, uploadCheckinPhoto, uploadSocialAvatar } from './frangada-photo';
import { readAvatar, writeAvatar } from './avatar';
import { PersonAvatar, PersonTap, SocialProfileSheet } from './social-profile';
import { REACTION_KINDS, REACTION_LABELS } from '@/lib/social-store';
import { raelPostPhrase } from '@/lib/rael-phrases';
import {
  activateSocial, createProfileLink, createSocialPost, deleteSocialIdentity, deleteSocialPost,
  getSocialState, reactSocial, redeemProfileLink, reportSocial, revokeProfileLink, searchSocialUser,
  sendSocialNudge, setSocialStatus, socialFriendAction, updateProfilePrivacy, updateSocialAvatar,
  updateSocialProfile,
} from '@/lib/social.functions';
import {
  PROFILE_LINK_TOKEN_RE, STATUS_KINDS, STATUS_LABELS, VISIBILITY_LABELS,
  profileLinkTokenFromSearch, profileLinkUrl,
  type ProfileVisibility, type StatusKind,
} from '@/lib/social-profile-rules';
import { FRANGOMETRO_URL } from '@/lib/social-growth';
import qrcode from 'qrcode-generator';
import { GRANJA_CACHE_MS, cachedLoad, peekCache } from '@/lib/granja-loja-cache';
import { GranjaSkeleton } from './page-skeletons';

type Person = { userId: string; username: string; displayName: string; bio: string; discoverable: boolean; paused: boolean; avatarUrl?: string | null; status?: StatusKind | null; nudgesEnabled?: boolean };
type FeedPost = {
  id: string; authorId: string; kind: string; text: string; createdAt: string;
  photoUrl?: string | null;
  author: Person; reactions: { counts: Record<string, number>; mine: string | null };
};
type SocialState = {
  profile: (Person & { shareWorkouts: boolean; status: StatusKind | null; statusVisibility: ProfileVisibility; achievementsVisibility: ProfileVisibility; hasProfileLink: boolean }) | null;
  friends: Person[]; incoming: Person[]; outgoing: Person[]; blocked: Person[]; feed: FeedPost[];
  nudgesSentToday: string[]; nudgesReceived: Person[];
};

const socialCacheKey = (userId: string, today: string) => `social:${userId}:${today}`;
const normalizeSocialState = (r: Partial<SocialState>): SocialState => ({
  profile: r.profile ?? null, friends: r.friends ?? [], incoming: r.incoming ?? [],
  outgoing: r.outgoing ?? [], blocked: r.blocked ?? [], feed: r.feed ?? [],
  nudgesSentToday: r.nudgesSentToday ?? [], nudgesReceived: r.nudgesReceived ?? [],
});
export function prefetchSocial(userId: string, today: string) {
  if (!userId) return;
  void cachedLoad(socialCacheKey(userId, today), GRANJA_CACHE_MS,
    async () => normalizeSocialState(await getSocialState({ data: { today } }) as Partial<SocialState>))
    .catch(() => undefined);
}

const REPORT_LABELS: Record<string, string> = {
  assedio: 'Assédio', spam: 'Spam', 'conteudo-inadequado': 'Conteúdo inadequado', outro: 'Outro',
};

/** QR do link do perfil, desenhado no aparelho (nada sai pra serviço externo). */
function ProfileQr({ url }: { url: string }) {
  const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
  const n = qr.getModuleCount(); const quiet = 2; const size = n + quiet * 2;
  const rects = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (qr.isDark(y, x)) rects.push(<rect key={`${x}-${y}`} x={x + quiet} y={y + quiet} width={1.02} height={1.02} />);
  }
  return <svg className="social-qr" viewBox={`0 0 ${size} ${size}`} role="img"
    aria-label="QR code do link do seu perfil">{rects}</svg>;
}

function SocialPanelInner({ view = 'feed' }: { view?: FrangadaView }) {
  const cloud = useCloud(); const c = useComplete();
  const [state, setState] = useState<SocialState | null>(() => cloud.session ? peekCache<SocialState>(socialCacheKey(cloud.session.user.id, c.today)) : null);
  const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState(''); const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState(''); const [discoverable, setDiscoverable] = useState(false);
  const [adult, setAdult] = useState(false);
  const [search, setSearch] = useState(''); const [found, setFound] = useState<Person | null>(null);
  const [searched, setSearched] = useState(false);
  const [postText, setPostText] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [raelPhraseIndex, setRaelPhraseIndex] = useState(0);
  const [reporting, setReporting] = useState<string | null>(null);
  const [moreActionsId, setMoreActionsId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [linkToken, setLinkToken] = useState('');
  const [linkNotice, setLinkNotice] = useState('');
  const [photoSyncFailed, setPhotoSyncFailed] = useState(false);
  const photoSyncTried = useRef(false);
  const [photoPromptOff, setPhotoPromptOff] = useState(() => {
    try { return Date.now() - Number(localStorage.getItem('frango-foto-convite-off') ?? 0) < 14 * 864e5; } catch { return false; }
  });

  const load = useCallback(async (force = false) => {
    const userId = cloud.session?.user.id;
    if (!userId) return;
    try {
      const next = await cachedLoad(socialCacheKey(userId, c.today), GRANJA_CACHE_MS,
        async () => normalizeSocialState(await getSocialState({ data: { today: c.today } }) as Partial<SocialState>),
        force);
      // A tela abre com o que já chegou; sincronizar a foto é segundo plano
      // e nunca segura a Granja no "Abrindo…" (era o gargalo de quem tinha
      // foto só no aparelho: upload + segunda consulta antes de renderizar).
      setState(next);
      window.dispatchEvent(new Event(FRIEND_REQUEST_REFRESH_EVENT));
      setError('');
      const local = readAvatar();
      if (next.profile && !next.profile.avatarUrl && local && !photoSyncTried.current) {
        photoSyncTried.current = true;
        void (async () => {
          try {
            const path = await uploadAvatarPhoto(local);
            await updateSocialAvatar({ data: { avatarPath: path } });
            await load(true);
          } catch { setPhotoSyncFailed(true); }
        })();
      } else if (next.profile?.avatarUrl && !local && !photoSyncTried.current) {
        // Foto única: a do servidor desce pro aparelho em segundo plano,
        // pra o Perfil mostrar a mesma foto da Granja em qualquer celular.
        photoSyncTried.current = true;
        void (async () => {
          try {
            const blob = await (await fetch(next.profile!.avatarUrl!)).blob();
            const dataUrl = await new Promise<string>((ok, no) => {
              const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = no; fr.readAsDataURL(blob);
            });
            if (dataUrl.startsWith('data:image/')) writeAvatar(dataUrl);
          } catch { /* sem foto local por enquanto; iniciais no Perfil */ }
        })();
      }
    } catch (e) {
      if (!peekCache(socialCacheKey(userId, c.today))) {
        setError(e instanceof Error ? e.message : 'Não consegui abrir o social agora.');
      }
    }
  }, [cloud.session, c.today]);
  useEffect(() => { if (cloud.session) void load(); }, [cloud.session, load]);
  useEffect(() => { if (cloud.accountName && !displayName) setDisplayName(cloud.accountName); }, [cloud.accountName, displayName]);
  // Link/QR do perfil (?perfil=TOKEN): vira pedido de amizade uma vez e
  // limpa a URL, pra recarregar não repetir.
  useEffect(() => {
    if (!cloud.session || !state?.profile) return;
    const token = profileLinkTokenFromSearch(window.location.search);
    if (!token) return;
    window.history.replaceState(null, '', window.location.pathname);
    void (async () => {
      try {
        const r = await redeemProfileLink({ data: { token } });
        setLinkNotice(r.state === 'amigos'
          ? `Você e @${r.person.username} já são amigos.`
          : r.state === 'pedido-recebido'
            ? `@${r.person.username} já te pediu amizade: aceita ali em Pedidos pra você.`
            : `Pedido enviado pra @${r.person.username}. Quando aceitar, vocês veem o feed um do outro.`);
        await load();
      } catch (e) { setLinkNotice(e instanceof Error ? e.message : 'Link inválido ou revogado.'); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloud.session, !!state?.profile]);

  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setError(''); setNotice('');
    try { await fn(); after?.(); await load(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não deu agora. Tente de novo.'); }
    finally { setBusy(false); }
  };

  if (!cloud.session) return <div className="ph-screen">
    <div className="social-explain">
      <strong>Amigos, feed e competição — só pra quem você aceitar</strong>
      <ol>
        <li>Você entra na conta e cria seu @.</li>
        <li>Amigo pede, você aceita. Sem aceite, ninguém vê nada seu.</li>
        <li>Vocês veem o feed um do outro e podem entrar na Granja: grupos com desafios de constância, a Frangada.</li>
      </ol>
      <p>Precisa de conta pra isso. Sem conta, treino e dieta continuam iguais. Peso, dieta, carga e localização nunca aparecem pros amigos.</p>
    </div>
    <Button asChild variant="app" size="touch" className="e-wide"><Link to="/auth">Entrar ou criar conta</Link></Button>
  </div>;

  if (!state) return <div className="ph-screen">{error
    ? <><p role="alert" className="e-auth-error">{error}</p><Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => void load(true)}>Tentar de novo</Button></>
    : <GranjaSkeleton />}</div>;

  if (!state.profile) return <div className="ph-screen">
    <div className="social-explain">
      <strong>Como funciona</strong>
      <ol>
        <li><b>Cria seu @</b> aqui embaixo. É assim que amigo te acha.</li>
        <li><b>Amizade é mútua:</b> um pede, o outro aceita. Só então vocês veem o feed um do outro.</li>
        <li><b>Você posta quando quiser</b> — nada sai automático. Dá pra usar o treino de hoje com um toque.</li>
        <li><b>Na aba Grupos</b> você cria grupo, convida por código e disputa desafio de constância. O ranking fica na aba Ranking.</li>
      </ol>
      <p>Sem algoritmo, sem plateia e sem feed público. Peso, dieta, carga e localização nunca aparecem. Pode pausar ou apagar o social quando quiser, sem tocar em treino e dieta.</p>
    </div>
    <label className="e-field">Seu @<input value={username} placeholder="ex.: frango.forte" autoCapitalize="none" onChange={e => setUsername(e.target.value)} /></label>
    <label className="e-field">Nome que aparece<input value={displayName} placeholder="Seu nome" onChange={e => setDisplayName(e.target.value)} /></label>
    <label className="e-field">Bio curta · opcional<input value={bio} maxLength={120} placeholder="Treinando sem pressa" onChange={e => setBio(e.target.value)} /></label>
    <label className="c-checkbox"><input type="checkbox" checked={discoverable} onChange={e => setDiscoverable(e.target.checked)} />Amigos podem me achar buscando meu @ exato</label>
    <label className="c-checkbox"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} />Tenho 18 anos ou mais e aceito participar do social</label>
    {error && <p role="alert" className="e-auth-error">{error}</p>}
    {linkNotice && <p role="status" className="social-warn">{linkNotice}</p>}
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

  const personRow = (p: Person, actions: React.ReactNode, pedido = false) =>
    <div className={pedido ? 'social-person social-person-pedido' : 'social-person'} key={p.userId}>
      <PersonTap person={p} onOpen={setViewingId}>
        <PersonAvatar person={p} />
        <span className="social-person-who">
          <strong>{p.displayName}</strong>
          <span>@{p.username}{pedido ? ' quer ser seu amigo' : ''}{p.status ? ` · ${STATUS_LABELS[p.status]}` : ''}</span>
          {p.bio && <small>{p.bio}</small>}
        </span>
      </PersonTap>
      <div className="social-actions">{actions}</div>
    </div>;

  return <div className="ph-screen social-panel">
    <div className="social-me">
      <PersonTap person={me} onOpen={setViewingId}>
        <PersonAvatar person={me} />
        <span style={{ display: 'grid' }}><strong>{me.displayName}</strong><span>@{me.username} · {state.friends.length} {state.friends.length === 1 ? 'amigo' : 'amigos'}</span>
        {me.paused && <small>Social pausado: ninguém vê seu feed.</small>}</span>
      </PersonTap></div>
    {error && <p role="alert" className="e-auth-error">{error}</p>}
    {notice && <div className="social-explain" role="status"><p style={{ margin: 0 }}>{notice}</p></div>}

    {!me.avatarUrl && !me.paused && !photoPromptOff && <div className="social-explain" role="status">
      <p style={{ margin: 0 }}><Camera aria-hidden="true" /> <strong>{photoSyncFailed ? 'Sua foto do Perfil ainda não subiu.' : 'A granja só vê suas iniciais.'}</strong>{' '}
      {photoSyncFailed ? 'Tenta pôr a foto de novo aqui que ela aparece pra amigo e grupo.' : 'Põe uma foto pra amigo e grupo te reconhecerem de cara. Só quem você aceita ou divide grupo vê.'}</p>
      <div className="social-actions">
        <label className="frangada-photo-pick"><Camera aria-hidden="true" />Pôr minha foto
          <input type="file" accept="image/*" aria-label="Pôr foto do perfil social" disabled={busy}
            onChange={e => { const f = e.target.files?.[0]; e.target.value = '';
              if (f) void run(async () => {
                const path = await uploadSocialAvatar(f);
                await updateSocialAvatar({ data: { avatarPath: path } });
              }); }} /></label>
        <Button variant="tool" size="touch" disabled={busy} onClick={() => {
          try { localStorage.setItem('frango-foto-convite-off', String(Date.now())); } catch { /* sem storage, some nesta abertura */ }
          setPhotoPromptOff(true);
        }}>Agora não</Button>
      </div>
    </div>}

    {(view === 'feed' || view === 'amigos') && state.nudgesReceived.length > 0 && <section aria-label="Cutucadas de hoje"><span className="e-label">CUTUCADA DO RAEL HOJE</span>
      {state.nudgesReceived.map(p => <div className="social-explain" key={p.userId}><p style={{ margin: 0 }}><BellRing aria-hidden="true" /> <strong>@{p.username}</strong> cutucou você: bora aparecer hoje? Treino ou descanso planejado, os dois contam.</p></div>)}</section>}

    {(view === 'feed' || view === 'amigos') && state.incoming.length > 0 && <section aria-label="Pedidos recebidos"><span className="e-label">PEDIDOS PRA VOCÊ</span>
      {state.incoming.map(p => personRow(p, <>
        <Button variant="app" size="touch" disabled={busy} onClick={() => friendAction(p.userId, 'aceitar')}><Check />Aceitar</Button>
        <Button variant="tool" size="touch" disabled={busy} onClick={() => friendAction(p.userId, 'recusar')}><X />Recusar</Button>
        <Button variant="tool" size="touch" disabled={busy} aria-label={`Bloquear @${p.username}`} onClick={() => friendAction(p.userId, 'bloquear')}><Ban /></Button>
      </>, true))}</section>}

    {view === 'feed' && <>
    <section aria-label="Check-in de hoje" className="frangada-checkin">
      <h3>Check-in de hoje</h3>
      <p className="e-muted" style={{ margin: 0 }}>Foto prova, frase provoca. Só seus amigos aceitos veem — nada posta automático.</p>
      <label className="e-field">Como foi?<textarea value={postText} maxLength={280} rows={2} placeholder="Treino feito, sofá derrotado." onChange={e => setPostText(e.target.value)} /></label>
      {photoPreview
        ? <div className="frangada-photo-preview"><img src={photoPreview} alt="Foto do seu check-in" />
            <button type="button" onClick={() => { setPhoto(null); setPhotoPreview(''); }}>Trocar foto</button></div>
        : <label className="frangada-photo-pick"><Camera aria-hidden="true" />Adicionar foto do treino
            <input type="file" accept="image/*" capture="environment" aria-label="Foto do check-in"
              onChange={e => { const f = e.target.files?.[0]; if (f) { setPhoto(f); setPhotoPreview(URL.createObjectURL(f)); } }} /></label>}
      {workoutText && postText !== workoutText && <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => setPostText(workoutText)}>Usar meu treino de hoje: “{workoutText}”</Button>}
      <Button variant="tool" size="touch" className="e-wide e-outline"
        onClick={() => { setPostText(raelPostPhrase(raelPhraseIndex)); setRaelPhraseIndex(i => i + 1); }}>
        Pedir uma frase do Rael
      </Button>
      {warnings.length > 0 && <p className="social-warn" role="alert">Isso parece conter {warnings.join(', ')}. Seus amigos vão ver. Se postar de novo, vai assim mesmo.</p>}
      <Button variant="app" size="touch" className="e-wide" disabled={busy || !postText.trim() || me.paused}
        onClick={() => void run(async () => {
          const photoPath = photo ? await uploadCheckinPhoto(photo) : undefined;
          await createSocialPost({ data: { kind: postText === workoutText ? 'treino' : 'texto', text: postText, confirmSensitive: warnings.length > 0, photoPath } });
        }, () => { setPostText(''); setPhoto(null); setPhotoPreview(''); })}>
        <Camera />Postar check-in
      </Button>
    </section>

    <section aria-label="Feed de amigos">
      <span className="e-label">FEED DE AMIGOS</span>
      {state.feed.length === 0 && <div className="social-explain"><p>{state.friends.length === 0
        ? 'Ainda sem amigos por aqui. Vai na aba Amigos, acha o @ da pessoa e manda o pedido. Quando ela aceitar, os check-ins dela aparecem aqui e os seus aparecem pra ela.'
        : 'Nenhum check-in ainda. O primeiro pode ser o seu, ali em cima: o sofá já está nervoso.'}</p></div>}
      {state.feed.map(post => <article className="social-post" key={post.id}>
        <header><PersonTap person={post.author} onOpen={setViewingId}>
          <PersonAvatar person={post.author} size="sm" />
          <span className="frangada-who"><strong>{post.author.displayName}</strong>
          <span>@{post.author.username} · {new Date(post.createdAt).toLocaleDateString('pt-BR')}{post.kind === 'treino' ? ' · check-in de treino' : ''}</span></span>
        </PersonTap></header>
        {post.photoUrl && <img className="frangada-post-photo" src={post.photoUrl} alt={`Foto do check-in de ${post.author.displayName}`} loading="lazy" decoding="async" />}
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

    </>}
    {(view === 'grupos' || view === 'ranking') && (me.paused
      ? <div className="social-explain"><p>Seu social está pausado. Despause na aba Amigos para voltar aos grupos e ao ranking.</p></div>
      : <CompetitionPanel meId={me.userId} today={c.today} trainedToday={!!todayWorkout} section={view} />)}

    {view === 'amigos' && <>
    <section aria-label="Amigos">
      <span className="e-label">AMIGOS ({state.friends.length})</span>
      {state.friends.map(p => personRow(p, <>
        {state.nudgesSentToday.includes(p.userId)
          ? <Button variant="tool" size="touch" disabled><BellRing />Cutucado hoje</Button>
          : p.nudgesEnabled === false
            ? <Button variant="tool" size="touch" disabled><BellRing />Cutucadas desligadas</Button>
            : <Button variant="app" size="touch" disabled={busy || me.paused}
                onClick={() => void run(() => sendSocialNudge({ data: { targetUserId: p.userId } }),
                  () => setNotice(`Cutucada do Rael enviada pra @${p.username}. Se o push estiver ativado, chega no aparelho; senão, aparece aqui no app.`))}>
                <BellRing />Cutucar</Button>}
        <Button variant="tool" size="touch" disabled={busy} aria-expanded={moreActionsId === p.userId}
          aria-label={`Mais ações para @${p.username}`}
          onClick={() => setMoreActionsId(moreActionsId === p.userId ? null : p.userId)}><Ellipsis />Mais ações</Button>
        {moreActionsId === p.userId && <div className="social-more-actions" role="group" aria-label={`Ações para @${p.username}`}>
          <Button variant="tool" size="touch" disabled={busy} onClick={() => friendAction(p.userId, 'desfazer')}>Desfazer amizade</Button>
          <Button variant="tool" size="touch" disabled={busy} onClick={() => friendAction(p.userId, 'bloquear')}><Ban />Bloquear</Button>
          <Button variant="tool" size="touch" disabled={busy}
            onClick={() => void run(() => reportSocial({ data: { targetKind: 'perfil', targetId: p.userId, category: 'outro' } }))}><Flag />Denunciar</Button>
        </div>}
      </>))}
      {state.outgoing.map(p => personRow(p, <>
        <span className="social-sent-pill">Pedido enviado</span>
        <Button variant="tool" size="touch" disabled={busy} onClick={() => friendAction(p.userId, 'desfazer')}>Cancelar pedido</Button>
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
      <div className="social-avatar-edit">
        <PersonAvatar person={me} size="lg" />
        <div>
          <strong>Foto do usuário</strong>
          <p className="e-muted">É a mesma foto do Perfil e da Granja: trocou aqui ou lá, muda nos dois. Aparece pra amigo, quem divide grupo com você e quem te achar pelo @. Sem foto, vão suas iniciais. A foto é recriada no aparelho, sem localização.</p>
          <div className="social-actions">
            <label className="frangada-photo-pick"><Camera aria-hidden="true" />{me.avatarUrl ? 'Trocar foto' : 'Pôr foto'}
              <input type="file" accept="image/*" aria-label="Foto do usuário" disabled={busy}
                onChange={e => { const f = e.target.files?.[0]; e.target.value = '';
                  if (f) void run(async () => {
                    const { path, dataUrl } = await uploadSocialAvatar(f);
                    await updateSocialAvatar({ data: { avatarPath: path } });
                    writeAvatar(dataUrl);
                  }); }} /></label>
            {me.avatarUrl && <Button variant="tool" size="touch" disabled={busy}
              onClick={() => void run(async () => {
                await updateSocialAvatar({ data: { avatarPath: null } });
                writeAvatar('');
              })}>
              Tirar foto</Button>}
          </div>
        </div>
      </div>
      <label className="e-field">Nome que aparece<input value={displayName || me.displayName} maxLength={40} onChange={e => setDisplayName(e.target.value)} /></label>
      <label className="e-field">Bio curta<input value={bio || me.bio} maxLength={120} onChange={e => setBio(e.target.value)} /></label>
      <label className="c-checkbox"><input type="checkbox" checked={me.discoverable} disabled={busy}
        onChange={e => void run(() => updateSocialProfile({ data: { displayName: displayName || me.displayName, bio: bio || me.bio, discoverable: e.target.checked, shareWorkouts: me.shareWorkouts, paused: me.paused, nudgesEnabled: me.nudgesEnabled !== false } }))} />
        Amigos podem me achar buscando meu @ exato</label>
      <label className="c-checkbox"><input type="checkbox" checked={me.paused} disabled={busy}
        onChange={e => void run(() => updateSocialProfile({ data: { displayName: displayName || me.displayName, bio: bio || me.bio, discoverable: me.discoverable, shareWorkouts: me.shareWorkouts, paused: e.target.checked, nudgesEnabled: me.nudgesEnabled !== false } }))} />
        Pausar social (some do feed dos amigos)</label>
      <label className="c-checkbox"><input type="checkbox" checked={me.nudgesEnabled !== false} disabled={busy}
        onChange={e => void run(() => updateSocialProfile({ data: { displayName: displayName || me.displayName, bio: bio || me.bio, discoverable: me.discoverable, shareWorkouts: me.shareWorkouts, paused: me.paused, nudgesEnabled: e.target.checked } }))} />
        Receber cutucada do Rael de amigos (no máximo 1 por amigo por dia)</label>
      <Button variant="tool" size="touch" className="e-wide e-outline" disabled={busy}
        onClick={() => void run(() => updateSocialProfile({ data: { displayName: displayName || me.displayName, bio: bio || me.bio, discoverable: me.discoverable, shareWorkouts: me.shareWorkouts, paused: me.paused, nudgesEnabled: me.nudgesEnabled !== false } }))}>
        Salvar nome e bio
      </Button>
      <div className="social-profile-extra">
        <strong>Status de hoje</strong>
        <p className="e-muted">Manual e só de hoje: amanhã some sozinho. Quem vê: {VISIBILITY_LABELS[me.statusVisibility].toLowerCase()}.</p>
        <div className="social-actions" role="group" aria-label="Status de hoje">
          {STATUS_KINDS.map(kind => <Button key={kind} variant="tool" size="touch" disabled={busy || me.paused}
            aria-pressed={me.status === kind} data-active={me.status === kind}
            onClick={() => void run(() => setSocialStatus({ data: { kind: me.status === kind ? null : kind, today: c.today } }))}>
            {STATUS_LABELS[kind]}</Button>)}
        </div>
      </div>
      <div className="social-profile-extra">
        <strong>Privacidade do perfil</strong>
        <label className="e-field">Quem vê meu status
          <select value={me.statusVisibility} disabled={busy}
            onChange={e => void run(() => updateProfilePrivacy({ data: { statusVisibility: e.target.value as ProfileVisibility, achievementsVisibility: me.achievementsVisibility } }))}>
            {(Object.keys(VISIBILITY_LABELS) as ProfileVisibility[]).map(v =>
              <option key={v} value={v}>{VISIBILITY_LABELS[v]}</option>)}
          </select></label>
        <label className="e-field">Quem vê minhas conquistas
          <select value={me.achievementsVisibility} disabled={busy}
            onChange={e => void run(() => updateProfilePrivacy({ data: { statusVisibility: me.statusVisibility, achievementsVisibility: e.target.value as ProfileVisibility } }))}>
            {(Object.keys(VISIBILITY_LABELS) as ProfileVisibility[]).map(v =>
              <option key={v} value={v}>{VISIBILITY_LABELS[v]}</option>)}
          </select></label>
        <p className="e-muted">Peso, dieta, carga e localização nunca aparecem, em nenhum nível.</p>
      </div>
      <div className="social-profile-extra">
        <strong><QrCode aria-hidden /> Meu link e QR</strong>
        <p className="e-muted">Quem abrir vira pedido de amizade pra você aceitar. Revogar mata o link na hora; gerar outro troca o código.</p>
        {linkToken && PROFILE_LINK_TOKEN_RE.test(linkToken) && <>
          <ProfileQr url={profileLinkUrl(FRANGOMETRO_URL, linkToken)} />
          <p className="e-muted" style={{ overflowWrap: 'anywhere' }}>{profileLinkUrl(FRANGOMETRO_URL, linkToken)}</p>
        </>}
        <div className="social-actions">
          <Button variant="tool" size="touch" disabled={busy || me.paused}
            onClick={() => void run(async () => { const r = await createProfileLink(); setLinkToken(r.token); })}>
            <Link2 />{me.hasProfileLink ? 'Gerar link novo' : 'Gerar meu link'}</Button>
          {linkToken && <Button variant="tool" size="touch" disabled={busy}
            onClick={() => { const url = profileLinkUrl(FRANGOMETRO_URL, linkToken);
              const text = `Me adiciona no Frangômetro (@${me.username}): ${url}`;
              if (navigator.share) void navigator.share({ text }).catch(() => undefined);
              else void navigator.clipboard?.writeText(text); }}>
            <Share2 />Compartilhar</Button>}
          {me.hasProfileLink && <Button variant="tool" size="touch" disabled={busy}
            onClick={() => void run(() => revokeProfileLink(), () => setLinkToken(''))}>
            Revogar link</Button>}
        </div>
      </div>
      <Button variant="tool" size="touch" className="e-wide e-outline" disabled={busy}
        onClick={() => { if (window.confirm('Apagar seu perfil social inteiro? Posts, amizades, grupos que você criou, desafios, check-ins e fotos somem. Treino e dieta ficam.')) void run(() => deleteSocialIdentity()); }}>
        <Trash2 />Apagar meu social
      </Button>
    </section>
    </>}
    <SocialProfileSheet userId={viewingId} today={c.today}
      onClose={() => setViewingId(null)} onChanged={() => void load(true)} />
  </div>;
}


// Social que quebra não derruba o app: cai aqui dentro, com saída pra tentar de novo.
class SocialBoundary extends Component<{ children: ReactNode }, { quebrou: boolean }> {
  override state = { quebrou: false };
  static getDerivedStateFromError() { return { quebrou: true }; }
  override componentDidCatch(error: unknown) { console.error('social quebrou isolado', error); }
  override render() {
    if (!this.state.quebrou) return this.props.children;
    return <div className="ph-screen">
      <p role="alert" className="e-auth-error">A parte de amigos travou aqui dentro. Treino e dieta seguem normais.</p>
      <Button variant="tool" size="touch" className="e-wide e-outline"
        onClick={() => this.setState({ quebrou: false })}>Tentar de novo</Button>
    </div>;
  }
}

export function SocialPanel({ view = 'feed' }: { view?: FrangadaView }) {
  return <SocialBoundary><SocialPanelInner view={view} /></SocialBoundary>;
}
