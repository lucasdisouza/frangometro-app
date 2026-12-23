import { useCallback, useEffect, useState } from 'react';
import { Ban, Bell, Camera, Check, Copy, Flag, LogOut, MessageCircle, Plus, Send, Share2, Trash2, Trophy, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CheckinMeme } from './checkin-meme';
import { GranjaCalendar } from './granja-calendar';
import type { CalendarCheckin } from './granja-calendar-rules';
import { PersonAvatar, PersonTap, SocialProfileSheet } from './social-profile';
import { CHALLENGE_DURATIONS, CHALLENGE_MODE_LABELS, CHECKIN_REACTION_KINDS, type ChallengeMode } from '@/lib/competition-rules';
import { REACTION_LABELS } from '@/lib/social-store';
import { raelPhrase } from '@/lib/rael-phrases';
import { inviteMessage, raelWeeklyChallenge } from '@/lib/social-growth';
import { CHALLENGE_TEMPLATES, challengePace, socialDigest, type Achievement, type DigestItem } from '@/lib/social-retention';
import {
  checkinChallenge, commentCheckin, createChallenge, createGroupInvite, createSocialGroup,
  deleteChallengeCheckin, deleteCheckinComment, deleteSocialGroup, getCompetitionState,
  invalidateChallengeCheckin, joinChallenge, leaveChallenge,
  leaveSocialGroup, reactCheckin, redeemGroupInvite, reportCheckinComment, reportCheckinPhoto,
  restoreCheckinPhoto, setCheckinPhoto,
} from '@/lib/competition.functions';
import { supabase } from '@/integrations/supabase/client';
import { GRANJA_CACHE_MS, cachedLoad, peekCache } from '@/lib/granja-loja-cache';
import { GranjaSkeleton } from './page-skeletons';

type Person = { userId: string; username: string; displayName: string; paused?: boolean; avatarUrl?: string | null; bio?: string };
type Standing = {
  userId: string; person: Person; teamName: string | null; weeklyGoal: number;
  workouts: number; expected: number; percent: number; points: number; restDays: number;
  photos: number; photoBonus: number;
  lastCheckin: string | null; streak: number; achievements: Achievement[];
};
type CheckinComment = { id: string; text: string; createdAt: string; person: Person };
type RecentCheckin = {
  id: string; userId: string; person: Person; localDate: string;
  kind: string; source: string; invalidated: boolean; invalidatedReason: string | null;
  hasPhoto: boolean; photoHidden: boolean; photoUrl: string | null;
  comments?: CheckinComment[];
  reactions?: { counts: Record<string, number>; mine: string | null };
};
type ChallengeView = {
  id: string; title: string; mode: ChallengeMode; startsOn: string; endsOn: string;
  status: 'aguardando' | 'rolando' | 'encerrado';
  myParticipation: { weeklyGoal: number; teamName: string | null } | null;
  standings: Standing[];
  cooperative: { percent: number; targetPercent: number; reached: boolean };
  teams: { teamName: string; members: number; percent: number; points: number }[];
  calendarCheckins?: CalendarCheckin[];
  recentCheckins: RecentCheckin[];
};
type GroupView = {
  id: string; name: string; description: string; ownerId: string; myRole: string;
  members: { person: Person; role: string }[]; challenges: ChallengeView[];
};

const fmtDay = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

// Foto de prova: recria a imagem no aparelho (canvas, máx. 1280px, JPEG).
// Recriar apaga EXIF/GPS e qualquer metadado — só os pixels sobem, para o
// bucket privado, na pasta da própria pessoa.
async function uploadCheckinPhoto(meId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Isso não parece uma foto.');
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    .catch(() => createImageBitmap(file));
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não consegui preparar a foto neste aparelho.');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', 0.82));
  if (!blob) throw new Error('Não consegui preparar a foto neste aparelho.');
  const path = `${meId}/checkins/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('social-media')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error('Não consegui subir a foto. Confere a internet e tenta de novo.');
  return path;
}

const competitionCacheKey = (meId: string) => `competition:${meId}`;
export function prefetchCompetition(meId: string) {
  if (!meId) return;
  void cachedLoad(competitionCacheKey(meId), GRANJA_CACHE_MS,
    async () => ((await getCompetitionState()).groups ?? []) as GroupView[])
    .catch(() => undefined);
}

export function CompetitionPanel({ meId, today, trainedToday, section = 'grupos' }: {
  meId: string; today: string; trainedToday: boolean; section?: 'grupos' | 'ranking';
}) {
  const [groups, setGroups] = useState<GroupView[] | null>(() => peekCache<GroupView[]>(competitionCacheKey(meId)));
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [groupName, setGroupName] = useState(''); const [inviteCode, setInviteCode] = useState('');
  const [generated, setGenerated] = useState<Record<string, string>>({});
  const [provocationIndex, setProvocationIndex] = useState(0);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [digestOn, setDigestOn] = useState(() => {
    try { return localStorage.getItem('frangada-resumo') !== 'off'; } catch { return true; }
  });

  const load = useCallback(async (force = false) => {
    try {
      const next = await cachedLoad(competitionCacheKey(meId), GRANJA_CACHE_MS,
        async () => ((await getCompetitionState()).groups ?? []) as GroupView[], force);
      setGroups(next); setError('');
    } catch (e) {
      if (!peekCache(competitionCacheKey(meId))) {
        setError(e instanceof Error ? e.message : 'Não consegui abrir a competição agora.');
      }
    }
  }, [meId]);
  useEffect(() => { void load(); }, [load]);

  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setError('');
    try { await fn(); after?.(); await load(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não deu agora. Tente de novo.'); }
    finally { setBusy(false); }
  };

  if (!groups) return <section aria-label="Grupos e desafios">
    <span className="e-label">GRANJA · GRUPOS E DESAFIOS</span>
    {error
      ? <><p role="alert" className="e-auth-error">{error}</p>
        <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => void load(true)}>Tentar de novo</Button></>
      : <GranjaSkeleton />}
  </section>;

  if (section === 'ranking') {
    const withChallenges = groups.filter(g => g.challenges.length > 0);
    return <section aria-label="Ranking" className="competition-panel">
      <span className="e-label">RANKING DA GRANJA</span>
      {error && <p role="alert" className="e-auth-error">{error}</p>}
      {withChallenges.length === 0 && <div className="social-explain">
        <p><strong>Nenhum desafio rolando ainda.</strong></p>
        <p>Vai na aba Grupos, cria um grupo (ou entra com código), convida a galera e o admin abre o desafio. O ranking aparece aqui: % da meta de cada um, descanso conta, carga não manda.</p>
      </div>}
      {withChallenges.map(g => <article className="social-post competition-group" key={g.id}>
        <header><span className="frangada-who"><strong>{g.name}</strong>
          <span>{g.members.length} {g.members.length === 1 ? 'pessoa' : 'pessoas'} · grupo privado</span></span></header>
        {g.challenges.map(c => <ChallengeCard key={c.id} challenge={c} meId={meId}
          today={today} trainedToday={trainedToday} busy={busy} run={run}
          isAdmin={g.myRole === 'admin'} rankingOnly onOpenProfile={setViewingId} />)}
      </article>)}
    </section>;
  }

  return <section aria-label="Grupos e desafios" className="competition-panel">
    <span className="e-label">GRANJA · GRUPOS E DESAFIOS</span>
    <div className="social-explain">
      <strong>A Frangada, competição da Granja, é constância, não carga</strong>
      <ol>
        <li><b>Cria um grupo</b> aqui embaixo ou entra com o código que te mandaram.</li>
        <li><b>Convida a galera:</b> admin gera o código e manda no WhatsApp ou Instagram.</li>
        <li><b>Admin cria o desafio</b> (7, 21 ou 30 dias) e cada um entra escolhendo sua meta: quantos treinos por semana.</li>
        <li><b>Check-in 1x por dia:</b> treinou ou descansou de propósito, marca aqui.</li>
      </ol>
      <p>O ranking é a <b>% da meta de cada um</b>: quem tem meta 2x e faz 2 empata com quem tem meta 6x e faz 6. Descanso planejado conta ponto, treinar além da meta não vira vantagem. Foto de prova no treino é opcional e dá +2 pts. Peso e carga nunca aparecem.</p>
    </div>
    {error && <p role="alert" className="e-auth-error">{error}</p>}
    <div className="social-explain" aria-label="Desafio do Rael desta semana">
      <p>🐔 <strong>Desafio do Rael desta semana: {raelWeeklyChallenge(today).title}</strong> — {raelWeeklyChallenge(today).hook} Cria no seu grupo em 7 dias, meta sugerida {raelWeeklyChallenge(today).suggestedWeeklyGoal}x/semana.</p>
    </div>
    <div className="social-explain" aria-label="Provocação do Rael">
      <p><strong>Rael provoca, com carinho:</strong> {raelPhrase('provocacao', provocationIndex)}</p>
      <Button variant="tool" size="touch" className="e-outline"
        onClick={() => setProvocationIndex(i => i + 1)}>Outra provocação</Button>
    </div>
    <DigestCard groups={groups} meId={meId} today={today} on={digestOn}
      toggle={() => setDigestOn(v => {
        try { localStorage.setItem('frangada-resumo', v ? 'off' : 'on'); } catch { /* aparelho sem storage */ }
        return !v;
      })} />
    {groups.length === 0 && <p className="e-muted">Começa criando um grupo e mandando o código pra galera, ou entra com um código que te mandaram. Sozinho também dá pra testar o desafio.</p>}

    {groups.map(g => <article className="social-post competition-group" key={g.id}>
      <header><strong>{g.name}</strong>
        <span>{g.members.length} {g.members.length === 1 ? 'pessoa' : 'pessoas'} · {g.myRole === 'admin' ? 'você é admin' : 'grupo privado'}</span></header>
      {g.description && <p>{g.description}</p>}
      {g.members.length === 1 && <p className="e-muted">Grupo só seu por enquanto: gera o convite e manda pra quem treina com você. Desafio com plateia segura mais que força de vontade.</p>}
      <GroupMembers group={g} meId={meId} onOpenProfile={setViewingId} />
      <div className="social-actions">
        {g.myRole === 'admin' && <Button variant="tool" size="touch" disabled={busy}
          onClick={() => void run(async () => {
            const r = await createGroupInvite({ data: { groupId: g.id } });
            setGenerated(prev => ({ ...prev, [g.id]: r.code }));
          })}><Users />Gerar convite</Button>}
        {g.ownerId === meId
          ? <Button variant="tool" size="touch" disabled={busy}
              onClick={() => { if (window.confirm(`Apagar o grupo ${g.name} e os desafios dele?`)) void run(() => deleteSocialGroup({ data: { groupId: g.id } })); }}>
              <Ban />Apagar grupo</Button>
          : <Button variant="tool" size="touch" disabled={busy}
              onClick={() => { if (window.confirm(`Sair do grupo ${g.name}?`)) void run(() => leaveSocialGroup({ data: { groupId: g.id } })); }}>
              <LogOut />Sair</Button>}
      </div>
      {generated[g.id] && <div className="social-explain" role="status">
        <p>Código de convite deste grupo (vale 7 dias, até 20 pessoas):</p>
        <p className="social-code"><strong>{generated[g.id]}</strong>
          <Button variant="tool" size="touch" aria-label="Copiar convite completo"
            onClick={() => void navigator.clipboard?.writeText(inviteMessage(g.name, generated[g.id]!))}><Copy />Copiar convite</Button>
          <Button variant="tool" size="touch" aria-label="Compartilhar convite"
            onClick={() => { const text = inviteMessage(g.name, generated[g.id]!);
              if (navigator.share) void navigator.share({ text }).catch(() => undefined);
              else void navigator.clipboard?.writeText(text); }}><Users />Mandar pra galera</Button></p>
        <p>A mensagem já explica a regra justa: ganha quem aparece, não quem levanta mais.</p>
      </div>}

      {g.challenges.map(c => <ChallengeCard key={c.id} challenge={c} meId={meId}
        today={today} trainedToday={trainedToday} busy={busy} run={run}
        isAdmin={g.myRole === 'admin'} onOpenProfile={setViewingId} />)}

      {g.myRole === 'admin'
        ? <NewChallenge groupId={g.id} today={today} busy={busy} run={run} />
        : g.challenges.length === 0 && <p className="e-muted">Nenhum desafio ainda neste grupo. Quem é admin cria o primeiro; aí cada um entra com a própria meta semanal.</p>}
    </article>)}

    <p className="e-muted">Começando do zero? Cria o grupo e gera o convite. Já te mandaram um código? Cola ele em “Entrar com código”.</p>
    <label className="e-field">Criar grupo<input value={groupName} maxLength={60}
      placeholder="ex.: Granja da firma" onChange={e => setGroupName(e.target.value)} /></label>
    <Button variant="app" size="touch" className="e-wide" disabled={busy || !groupName.trim()}
      onClick={() => void run(() => createSocialGroup({ data: { name: groupName } }), () => setGroupName(''))}>
      <Plus />Criar grupo privado
    </Button>
    <label className="e-field">Entrar com código de convite<input value={inviteCode}
      autoCapitalize="characters" placeholder="ex.: ABC234XYZ" onChange={e => setInviteCode(e.target.value)} /></label>
    <Button variant="tool" size="touch" className="e-wide e-outline" disabled={busy || inviteCode.trim().length < 6}
      onClick={() => void run(() => redeemGroupInvite({ data: { code: inviteCode } }), () => setInviteCode(''))}>
      <Users />Entrar no grupo
    </Button>
    <SocialProfileSheet userId={viewingId} today={today}
      onClose={() => setViewingId(null)} onChanged={() => void load(true)} />
  </section>;
}

// Quem faz parte da mesma Granja: todo mundo do grupo, mesmo quem ainda
// não entrou em desafio nenhum. Só o grupo privado vê; nada de peso, carga,
// calorias, localização ou horário — nome, @ e selo de admin, só.
export function GroupMembers({ group: g, meId, onOpenProfile }: { group: GroupView; meId: string; onOpenProfile?: (userId: string) => void }) {
  const isAdmin = (m: GroupView['members'][number]) =>
    m.role === 'admin' || m.person.userId === g.ownerId;
  const sorted = [...g.members].sort((a, b) =>
    Number(isAdmin(b)) - Number(isAdmin(a))
    || a.person.displayName.localeCompare(b.person.displayName, 'pt-BR'));
  return <div className="granja-members">
    <strong><Users aria-hidden /> Quem tá na granja · {sorted.length}</strong>
    <ul aria-label={`Membros de ${g.name}`}>
      {sorted.map(m => <li key={m.person.userId} data-me={m.person.userId === meId || undefined}>
        <PersonTap person={m.person} onOpen={id => onOpenProfile?.(id)}>
          <PersonAvatar person={m.person} size="sm" />
          <span className="granja-member-who">
            <strong>{m.person.displayName}</strong>
            <span>@{m.person.username}</span>
          </span>
        </PersonTap>
        {isAdmin(m) && <span className="granja-member-badge">Admin</span>}
        {m.person.userId === meId && <span className="granja-member-badge" data-you>você</span>}
      </li>)}
    </ul>
    <p className="e-muted">Só quem é deste grupo privado vê esta lista. Toca numa pessoa pra ver o perfil dela.</p>
  </div>;
}

function DigestCard({ groups, meId, today, on, toggle }: {
  groups: GroupView[]; meId: string; today: string; on: boolean; toggle: () => void;
}) {
  const items: DigestItem[] = [];
  for (const g of groups) for (const c of g.challenges) {
    const mine = c.standings.find(r => r.userId === meId);
    const checkedToday = c.recentCheckins.some(k => k.userId === meId && k.localDate === today && !k.invalidated);
    if (c.status === 'rolando' && mine && !checkedToday) {
      const pace = challengePace({ startsOn: c.startsOn, endsOn: c.endsOn, today,
        workouts: mine.workouts, expected: mine.expected, checkedToday, lastCheckin: mine.lastCheckin });
      items.push({ id: `checkin-${c.id}`, priority: pace.daysLeft <= 2 ? 1 : 3,
        text: `${c.title}: ${pace.headline} ${pace.nextAction}` });
    }
    if (c.status === 'aguardando') items.push({ id: `start-${c.id}`, priority: 4,
      text: `${c.title} começa ${fmtDay(c.startsOn)}. Meta escolhida, sem correria.` });
    const othersToday = c.recentCheckins.filter(k => k.userId !== meId && k.localDate === today && !k.invalidated).length;
    if (othersToday > 0) items.push({ id: `others-${c.id}`, priority: 5,
      text: `${othersToday} ${othersToday === 1 ? 'pessoa já fez' : 'pessoas já fizeram'} check-in hoje em ${c.title}.` });
    if (mine && (mine.achievements ?? []).length > 0 && c.status === 'rolando') {
      const last = mine.achievements[(mine.achievements ?? []).length - 1]!;
      items.push({ id: `badge-${c.id}-${last.id}`, priority: 6,
        text: `Conquista em ${c.title}: ${last.label}. ${last.hint}` });
    }
  }
  const digest = socialDigest(items);
  return <div className="competition-digest">
    <div className="social-actions">
      <strong><Bell /> Resumo da Granja</strong>
      <Button variant="tool" size="touch" aria-pressed={on} onClick={toggle}>{on ? 'Ligado' : 'Desligado'}</Button>
    </div>
    {on
      ? digest.length
        ? <ul>{digest.map(i => <li key={i.id}>{i.text}</li>)}</ul>
        : <p className="e-muted">Nada pendente. Resumo agrupado aqui dentro, no máximo 3 avisos, sem spam e sem push novo.</p>
      : <p className="e-muted">Resumo desligado neste aparelho. Os desafios continuam iguais.</p>}
  </div>;
}

function NewChallenge({ groupId, today, busy, run }: {
  groupId: string; today: string; busy: boolean;
  run: (fn: () => Promise<unknown>, after?: () => void) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(''); const [mode, setMode] = useState<ChallengeMode>('constancia');
  const [duration, setDuration] = useState<number>(21); const [startsOn, setStartsOn] = useState(today);
  if (!open) return <Button variant="tool" size="touch" className="e-wide e-outline"
    disabled={busy} onClick={() => setOpen(true)}><Trophy />Criar desafio</Button>;
  return <div className="competition-form">
    <div className="social-actions" role="group" aria-label="Modelos prontos de desafio">
      {CHALLENGE_TEMPLATES.map(t => <Button key={t.id} variant="tool" size="touch" disabled={busy}
        title={t.hint}
        onClick={() => { setTitle(t.title); setMode(t.mode); setDuration(t.durationDays); }}>
        {t.label}</Button>)}
    </div>
    <p className="e-muted">Modelo pronto preenche nome, tipo e duração. Você ainda pode mudar tudo antes de criar.</p>
    <label className="e-field">Nome do desafio<input value={title} maxLength={80}
      placeholder="ex.: 21 dias sem fugir" onChange={e => setTitle(e.target.value)} /></label>
    <label className="e-field">Tipo<select value={mode} onChange={e => setMode(e.target.value as ChallengeMode)}>
      {(Object.keys(CHALLENGE_MODE_LABELS) as ChallengeMode[]).map(m =>
        <option key={m} value={m}>{CHALLENGE_MODE_LABELS[m]}</option>)}
    </select></label>
    <label className="e-field">Começa em<input type="date" value={startsOn} min={today}
      onChange={e => setStartsOn(e.target.value)} /></label>
    <div className="social-explain"><p><b>Constância:</b> ranking individual pela % da meta de cada um. <b>Cooperativo:</b> o grupo inteiro mira uma meta junto, ninguém fica por último. <b>Equipes:</b> time contra time pela média da % pessoal.</p></div>
    <label className="e-field">Duração<select value={duration} onChange={e => setDuration(Number(e.target.value))}>
      {CHALLENGE_DURATIONS.map(d => <option key={d} value={d}>{d} dias</option>)}
    </select></label>
    <Button variant="app" size="touch" className="e-wide" disabled={busy || !title.trim() || !startsOn}
      onClick={() => void run(
        () => createChallenge({ data: { groupId, title, mode, startsOn, durationDays: duration } }),
        () => { setOpen(false); setTitle(''); })}>
      <Trophy />Criar desafio
    </Button>
  </div>;
}

function ChallengeCard({ challenge: c, meId, today, trainedToday, busy, run, isAdmin, rankingOnly = false, onOpenProfile }: {
  challenge: ChallengeView; meId: string; today: string; trainedToday: boolean;
  busy: boolean; isAdmin: boolean; rankingOnly?: boolean;
  onOpenProfile?: ((userId: string) => void) | undefined;
  run: (fn: () => Promise<unknown>, after?: () => void) => Promise<void>;
}) {
  const [goal, setGoal] = useState(c.myParticipation?.weeklyGoal ?? 3);
  const [team, setTeam] = useState(c.myParticipation?.teamName ?? '');
  const [photo, setPhoto] = useState<{ path: string; preview: string } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const myToday = c.recentCheckins.find(k => k.userId === meId && k.localDate === today && !k.invalidated);
  const myCheckinToday = myToday;
  const checkedToday = !!myToday;
  const myStanding = c.standings.find(r => r.userId === meId);
  const pickPhoto = async (file: File | undefined, attachTo?: string) => {
    if (!file) return;
    setPhotoBusy(true); setPhotoError('');
    try {
      const path = await uploadCheckinPhoto(meId, file);
      if (attachTo) {
        await run(() => setCheckinPhoto({ data: { checkinId: attachTo, photoPath: path } }));
      } else {
        setPhoto({ path, preview: URL.createObjectURL(file) });
      }
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'Não consegui usar essa foto.');
    } finally { setPhotoBusy(false); }
  };
  const mine = myStanding;
  const pace = mine ? challengePace({
    startsOn: c.startsOn, endsOn: c.endsOn, today,
    workouts: mine.workouts, expected: mine.expected, checkedToday,
    lastCheckin: mine.lastCheckin,
  }) : null;
  const recap = c.status === 'encerrado' && c.standings.length
    ? `Granja · Frangada ${c.title}: ${c.standings.slice(0, 3).map((r, i) => `${i + 1}º ${r.person.displayName} (${r.percent}% da meta)`).join(' · ')}. Constância venceu, o sofá perdeu.`
    : '';
  return <div className="competition-challenge">
    <header><strong>{c.title}</strong>
      <span>{CHALLENGE_MODE_LABELS[c.mode]} · {fmtDay(c.startsOn)} a {fmtDay(c.endsOn)}
        {c.status === 'aguardando' ? ' · ainda não começou' : c.status === 'encerrado' ? ' · encerrado' : ''}</span></header>

    {pace && <p className="competition-progress" data-pace={pace.status}>
      <strong>{pace.headline}</strong> {pace.nextAction}
      {mine && mine.streak >= 2 ? ` Sequência: ${mine.streak} dias.` : ''}
    </p>}
    {recap && <div className="social-actions">
      <Button variant="tool" size="touch" disabled={busy}
        onClick={() => {
          if (navigator.share) void navigator.share({ text: recap }).catch(() => {});
          else void navigator.clipboard?.writeText(recap);
        }}><Share2 />Compartilhar resultado</Button>
    </div>}
    {c.mode === 'cooperativo' && <p className="competition-progress">
      Grupo em <strong>{c.cooperative.percent}%</strong> da meta de {c.cooperative.targetPercent}%
      {c.cooperative.reached ? ' — meta batida, todo mundo ganha. O sofá perdeu.' : ' — todo mundo junto, ninguém fica pra trás.'}
    </p>}
    {c.mode === 'equipes' && c.teams.length > 0 && <ol className="competition-ranking" aria-label="Ranking das equipes">
      {c.teams.map((t, i) => <li key={t.teamName}>
        <span>{i + 1}º {t.teamName} ({t.members})</span><strong>{t.percent}%</strong>
      </li>)}
    </ol>}

    {c.standings.length === 0
      ? <p className="e-muted">Ninguém dentro ainda. Entra escolhendo sua meta semanal aqui embaixo: é ela que manda no ranking, não a carga nem o peso.</p>
      : <>
        {c.standings.length >= 2 && <div className="frangada-podium" aria-hidden="true">
          {[c.standings[1], c.standings[0], c.standings[2]].map((r, i) => r
            ? <div key={r.userId}>
                <PersonTap person={r.person} onOpen={id => onOpenProfile?.(id)}>
                  <PersonAvatar person={r.person} />
                  <b>{r.person.displayName}</b>
                </PersonTap><span>{r.percent}% da meta</span>
                <span className="frangada-step" style={{ height: i === 1 ? 56 : i === 0 ? 40 : 28 }}>{i === 1 ? 1 : i === 0 ? 2 : 3}º</span>
              </div>
            : <div key={`vazio-${i}`} />)}
        </div>}
        <ol className="competition-ranking" aria-label="Ranking do desafio">
          {c.standings.map((r, i) => <li key={r.userId} data-me={r.userId === meId || undefined}>
            <span className="frangada-pos">{i + 1}º</span>
            <PersonAvatar person={r.person} size="sm" />
            <span><PersonTap person={r.person} onOpen={id => onOpenProfile?.(id)}><strong>{r.person.displayName}</strong></PersonTap>{r.teamName ? ` · ${r.teamName}` : ''}
              <small> {r.workouts}/{r.expected} treinos · meta {r.weeklyGoal}x/semana{r.restDays ? ` · ${r.restDays} descanso` : ''}{r.photos ? ` · ${r.photos} foto${r.photos > 1 ? 's' : ''} de prova (+${r.photoBonus})` : ''}{r.streak >= 2 ? ` · ${r.streak} dias seguidos` : ''}</small>
              {(r.achievements ?? []).length > 0 && <small className="competition-badges">{(r.achievements ?? []).slice(-3).map(a =>
                <span key={a.id} title={a.hint}>{a.label}</span>)}</small>}</span>
            <strong>{r.percent}%</strong>
            <span className="frangada-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, r.percent)}%` }} /></span>
          </li>)}
        </ol>
        </>}

    {c.standings.length > 0 && <GranjaCalendar
      startsOn={c.startsOn} endsOn={c.endsOn} today={today} meId={meId}
      people={c.standings.map(r => ({ userId: r.userId, displayName: r.person.displayName, avatarUrl: r.person.avatarUrl ?? null }))}
      checkins={c.calendarCheckins ?? c.recentCheckins.map(k => ({
        userId: k.userId, localDate: k.localDate, kind: k.kind,
        invalidated: k.invalidated,
        photoUrl: k.photoHidden || k.invalidated ? null : k.photoUrl,
      }))} />}

    {c.status !== 'encerrado' && (!c.myParticipation || c.status === 'aguardando') && <div className="competition-form">
      <p className="e-muted">Sua meta é quantos treinos por semana você promete. O ranking compara a % dessa meta: meta 2x cumprida vale igual a meta 6x cumprida. Depois que o desafio começa, a meta trava.</p>
      <label className="e-field">Minha meta (treinos por semana)
        <select value={goal} onChange={e => setGoal(Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n}x por semana</option>)}
        </select></label>
      {c.mode === 'equipes' && <label className="e-field">Minha equipe<input value={team} maxLength={30}
        placeholder="ex.: Frangos" onChange={e => setTeam(e.target.value)} /></label>}
      <Button variant="app" size="touch" className="e-wide"
        disabled={busy || (c.mode === 'equipes' && !team.trim())}
        onClick={() => void run(() => joinChallenge({
          data: { challengeId: c.id, weeklyGoal: goal, teamName: team || undefined },
        }))}>
        <Check />{c.myParticipation ? 'Salvar minha meta' : 'Entrar no desafio'}
      </Button>
    </div>}

    {c.myParticipation && c.status === 'rolando' && <div className="social-actions">
      {checkedToday
        ? <span className="e-muted">Check-in de hoje feito. É um por dia: constância ganha, excesso não.
            {myToday?.kind === 'treino' && !myToday.hasPhoto && <>
              {' '}<label className="competition-photo-label">
                <Camera />{photoBusy ? 'Preparando foto…' : 'Adicionar foto de prova (+2 pts)'}
                <input type="file" accept="image/*" capture="environment" hidden
                  disabled={busy || photoBusy}
                  onChange={e => { void pickPhoto(e.target.files?.[0], myToday.id); e.target.value = ''; }} />
              </label>
              {photoError && <span role="alert" className="e-auth-error">{photoError}</span>}
            </>}
          </span>
        : <>
            <div className="competition-photo-pick">
              {photo
                ? <span className="competition-photo-preview">
                    <img src={photo.preview} alt="Prévia da foto de prova" />
                    <span>Foto de prova pronta (+2 pts), só o grupo vê.</span>
                    <Button variant="tool" size="touch" aria-label="Tirar a foto de prova"
                      disabled={busy || photoBusy} onClick={() => setPhoto(null)}><X /></Button>
                  </span>
                : <label className="competition-photo-label">
                    <Camera />{photoBusy ? 'Preparando foto…' : 'Foto de prova (opcional, +2 pts)'}
                    <input type="file" accept="image/*" capture="environment" hidden
                      disabled={busy || photoBusy}
                      onChange={e => { void pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
                  </label>}
              <small>Sem localização: a foto é recriada no aparelho e perde GPS e metadados antes de subir.</small>
              {photoError && <p role="alert" className="e-auth-error">{photoError}</p>}
            </div>
            <Button variant="app" size="touch" disabled={busy || photoBusy}
              onClick={() => void run(() => checkinChallenge({
                data: { challengeId: c.id, localDate: today, kind: 'treino', source: trainedToday ? 'app' : 'manual', photoPath: photo?.path },
              }), () => setPhoto(null))}>
              <Check />{trainedToday ? 'Check-in do treino de hoje' : 'Treinei hoje (manual)'}
            </Button>
            <Button variant="tool" size="touch" disabled={busy}
              onClick={() => void run(() => checkinChallenge({
                data: { challengeId: c.id, localDate: today, kind: 'descanso', source: 'manual' },
              }))}>Descanso planejado</Button>
          </>}
      {myCheckinToday && <CheckinMeme seed={`${today}-${c.id}`}
        context={{ kind: myCheckinToday.kind === 'descanso' ? 'descanso' : 'treino',
          challengeTitle: c.title, ...(myStanding ? { percent: myStanding.percent } : {}),
          dateLabel: new Date(`${today}T12:00:00`).toLocaleDateString('pt-BR') }} />}
      <Button variant="tool" size="touch" disabled={busy}
        onClick={() => { if (window.confirm('Sair do desafio? Seu ranking some.')) void run(() => leaveChallenge({ data: { challengeId: c.id } })); }}>
        Sair do desafio</Button>
    </div>}

    {c.recentCheckins.length > 0 && <details className="competition-checkins" open={rankingOnly || undefined}>
      <summary>Check-ins recentes · comenta e reage</summary>
      <p className="e-muted">Quem é do grupo ou amigo de quem fez o check-in pode comentar e reagir. Provocação com carinho: o Rael tá de olho.</p>
      {c.recentCheckins.map(k => <CheckinThread key={k.id} checkin={k} meId={meId}
        busy={busy} run={run} isAdmin={isAdmin} onOpenProfile={onOpenProfile} />)}
    </details>}
  </div>;
}

function CheckinThread({ checkin: k, meId, busy, run, isAdmin, onOpenProfile }: {
  checkin: RecentCheckin; meId: string; busy: boolean; isAdmin: boolean;
  onOpenProfile?: ((userId: string) => void) | undefined;
  run: (fn: () => Promise<unknown>, after?: () => void) => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const [reported, setReported] = useState<Record<string, boolean>>({});
  const comments = k.comments ?? [];
  const reactions = k.reactions ?? { counts: {}, mine: null };
  const canModerate = (authorId: string) => authorId === meId || k.userId === meId || isAdmin;
  return <div className="competition-checkin">
    <div className="social-person">
      {k.photoUrl
        ? <img className="frangada-checkin-photo" src={k.photoUrl} alt={`Foto do check-in de ${k.person.displayName}`} loading="lazy" decoding="async" />
        : <PersonAvatar person={k.person} size="sm" />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <PersonTap person={k.person} onOpen={id => onOpenProfile?.(id)}><strong>{k.person.displayName}</strong></PersonTap>
        <span>{fmtDay(k.localDate)} · {k.kind === 'treino' ? 'treino' : 'descanso'}
          {k.source !== 'manual' ? ` · ${k.source}` : ''}
          {k.hasPhoto && !k.photoHidden ? ' · foto de prova (+2)' : ''}
          {k.photoHidden ? ' · foto oculta por denúncia' : ''}
          {k.invalidated ? ` · invalidado${k.invalidatedReason ? `: ${k.invalidatedReason}` : ''}` : ''}</span>
      </div>
      <div className="social-actions">
        {k.userId === meId && k.hasPhoto && <Button variant="tool" size="touch" disabled={busy}
          onClick={() => { if (window.confirm('Remover a foto de prova? O bônus de +2 pts sai junto.')) void run(() => setCheckinPhoto({ data: { checkinId: k.id, photoPath: null } })); }}>
          Remover foto</Button>}
        {k.userId !== meId && k.hasPhoto && !k.photoHidden && <Button variant="tool" size="touch" disabled={busy}
          aria-label={`Denunciar foto de ${k.person.displayName}`}
          onClick={() => { if (window.confirm('Denunciar esta foto? Ela some do grupo na hora, até o admin revisar.')) void run(() => reportCheckinPhoto({ data: { checkinId: k.id } })); }}>
          <Flag />Denunciar foto</Button>}
        {isAdmin && k.photoHidden && <Button variant="tool" size="touch" disabled={busy}
          onClick={() => void run(() => restoreCheckinPhoto({ data: { checkinId: k.id } }))}>
          Restaurar foto</Button>}
        {k.userId === meId && !k.invalidated && <Button variant="tool" size="touch" disabled={busy}
          onClick={() => void run(() => deleteChallengeCheckin({ data: { checkinId: k.id } }))}>Desfazer</Button>}
        {isAdmin && k.userId !== meId && !k.invalidated && <Button variant="tool" size="touch" disabled={busy}
          aria-label={`Invalidar check-in de ${k.person.displayName}`}
          onClick={() => {
            const reason = window.prompt('Motivo da invalidação (fica registrado):');
            if (reason?.trim()) void run(() => invalidateChallengeCheckin({ data: { checkinId: k.id, reason } }));
          }}><Flag /></Button>}
      </div>
    </div>
    {!k.invalidated && <>
      <div className="social-actions" aria-label={`Reagir ao check-in de ${k.person.displayName}`}>
        {CHECKIN_REACTION_KINDS.map(kind => <Button key={kind} variant="tool" size="touch" disabled={busy}
          data-active={reactions.mine === kind || undefined}
          aria-pressed={reactions.mine === kind}
          onClick={() => void run(() => reactCheckin({ data: { checkinId: k.id, kind } }))}>
          {REACTION_LABELS[kind]}{reactions.counts[kind] ? ` ${reactions.counts[kind]}` : ''}
        </Button>)}
      </div>
      {comments.map(cm => <div className="social-person competition-comment" key={cm.id}>
        <PersonAvatar person={cm.person} size="sm" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <PersonTap person={cm.person} onOpen={id => onOpenProfile?.(id)}><strong>{cm.person.displayName}</strong></PersonTap>
          <span>{cm.text}</span></div>
        <div className="social-actions">
          {canModerate(cm.person.userId)
            ? <Button variant="tool" size="touch" disabled={busy}
                aria-label={`Apagar comentário de ${cm.person.displayName}`}
                onClick={() => { if (window.confirm('Apagar este comentário?')) void run(() => deleteCheckinComment({ data: { commentId: cm.id } })); }}>
                <Trash2 /></Button>
            : reported[cm.id]
              ? <span className="e-muted">Denunciado</span>
              : <Button variant="tool" size="touch" disabled={busy}
                  aria-label={`Denunciar comentário de ${cm.person.displayName}`}
                  onClick={() => void run(
                    () => reportCheckinComment({ data: { commentId: cm.id, authorId: cm.person.userId, category: 'conteudo-inadequado' } }),
                    () => setReported(prev => ({ ...prev, [cm.id]: true })))}>
                  <Flag /></Button>}
        </div>
      </div>)}
      <form className="competition-comment-form" onSubmit={e => {
        e.preventDefault();
        if (!draft.trim()) return;
        void run(() => commentCheckin({ data: { checkinId: k.id, text: draft } }), () => setDraft(''));
      }}>
        <label className="e-field">
          <input aria-label={`Comentar no check-in de ${k.person.displayName}`} value={draft} maxLength={200}
            placeholder="Comenta aí…"
            onChange={e => setDraft(e.target.value)} />
        </label>
        <Button type="submit" variant="tool" size="touch" disabled={busy || !draft.trim()}>
          <Send />Comentar</Button>
      </form>
      {comments.length === 0 && <p className="e-muted"><MessageCircle aria-hidden /> Ninguém comentou ainda. Seja a primeira provocação do bem.</p>}
    </>}
  </div>;
}
