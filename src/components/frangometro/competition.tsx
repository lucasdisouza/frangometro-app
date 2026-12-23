import { useCallback, useEffect, useState } from 'react';
import { Ban, Check, Copy, Flag, LogOut, MessageCircle, Plus, Send, Trash2, Trophy, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CHALLENGE_DURATIONS, CHALLENGE_MODE_LABELS, type ChallengeMode } from '@/lib/competition-rules';
import {
  checkinChallenge, commentCheckin, createChallenge, createGroupInvite,
  createSocialGroup, deleteChallengeCheckin, deleteCheckinComment,
  deleteSocialGroup, getCompetitionState, invalidateChallengeCheckin,
  joinChallenge, leaveChallenge, leaveSocialGroup, reactCheckin,
  redeemGroupInvite, reportCheckinComment,
} from '@/lib/competition.functions';
import { REACTION_KINDS, REACTION_LABELS } from '@/lib/social-store';

type Person = { userId: string; username: string; displayName: string };
type Standing = {
  userId: string; person: Person; teamName: string | null; weeklyGoal: number;
  workouts: number; expected: number; percent: number; points: number; restDays: number;
};
type CheckinComment = { id: string; text: string; createdAt: string; person: Person };
type RecentCheckin = {
  id: string; userId: string; person: Person; localDate: string;
  kind: string; source: string; invalidated: boolean; invalidatedReason: string | null;
  comments: CheckinComment[];
  reactions: { counts: Record<string, number>; mine: string | null };
};
type ChallengeView = {
  id: string; title: string; mode: ChallengeMode; startsOn: string; endsOn: string;
  status: 'aguardando' | 'rolando' | 'encerrado';
  myParticipation: { weeklyGoal: number; teamName: string | null } | null;
  standings: Standing[];
  cooperative: { percent: number; targetPercent: number; reached: boolean };
  teams: { teamName: string; members: number; percent: number; points: number }[];
  recentCheckins: RecentCheckin[];
};
type GroupView = {
  id: string; name: string; description: string; ownerId: string; myRole: string;
  members: { person: Person; role: string }[]; challenges: ChallengeView[];
};

const fmtDay = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

export function CompetitionPanel({ meId, today, trainedToday }: {
  meId: string; today: string; trainedToday: boolean;
}) {
  const [groups, setGroups] = useState<GroupView[] | null>(null);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [groupName, setGroupName] = useState(''); const [inviteCode, setInviteCode] = useState('');
  const [generated, setGenerated] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const r = await getCompetitionState();
      setGroups(r.groups as GroupView[]); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Não consegui abrir a competição agora.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setError('');
    try { await fn(); after?.(); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não deu agora. Tente de novo.'); }
    finally { setBusy(false); }
  };

  if (!groups) return <section aria-label="Grupos e desafios">
    <span className="e-label">FRANGADA · GRUPOS E DESAFIOS</span>
    {error
      ? <><p role="alert" className="e-auth-error">{error}</p>
        <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => void load()}>Tentar de novo</Button></>
      : <p className="e-muted">Abrindo a Frangada…</p>}
  </section>;

  return <section aria-label="Grupos e desafios" className="competition-panel">
    <span className="e-label">FRANGADA · GRUPOS E DESAFIOS</span>
    <div className="social-explain">
      <strong>Frangada é competição de constância, não de carga</strong>
      <ol>
        <li><b>Cria um grupo</b> aqui embaixo ou entra com o código que te mandaram.</li>
        <li><b>Convida a galera:</b> admin gera o código e manda no WhatsApp ou Instagram.</li>
        <li><b>Admin cria o desafio</b> (7, 21 ou 30 dias) e cada um entra escolhendo sua meta: quantos treinos por semana.</li>
        <li><b>Check-in 1x por dia:</b> treinou ou descansou de propósito, marca aqui.</li>
      </ol>
      <p>O ranking é a <b>% da meta de cada um</b>: quem tem meta 2x e faz 2 empata com quem tem meta 6x e faz 6. Descanso planejado conta ponto, treinar além da meta não vira vantagem. Peso e carga nunca aparecem.</p>
    </div>
    {error && <p role="alert" className="e-auth-error">{error}</p>}

    {groups.map(g => <article className="social-post competition-group" key={g.id}>
      <header><strong>{g.name}</strong>
        <span>{g.members.length} {g.members.length === 1 ? 'pessoa' : 'pessoas'} · {g.myRole === 'admin' ? 'você é admin' : 'grupo privado'}</span></header>
      {g.description && <p>{g.description}</p>}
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
          <Button variant="tool" size="touch" aria-label="Copiar código de convite"
            onClick={() => void navigator.clipboard?.writeText(generated[g.id]!)}><Copy />Copiar</Button></p>
        <p>Manda esse código no WhatsApp ou Instagram. A pessoa entra aqui em “Entrar com código de convite”.</p>
      </div>}

      {g.challenges.map(c => <ChallengeCard key={c.id} challenge={c} meId={meId}
        today={today} trainedToday={trainedToday} busy={busy} run={run}
        isAdmin={g.myRole === 'admin'} />)}

      {g.myRole === 'admin'
        ? <NewChallenge groupId={g.id} today={today} busy={busy} run={run} />
        : g.challenges.length === 0 && <p className="e-muted">Nenhum desafio ainda neste grupo. Quem é admin cria o primeiro; aí cada um entra com a própria meta semanal.</p>}
    </article>)}

    <p className="e-muted">Começando do zero? Cria o grupo e gera o convite. Já te mandaram um código? Cola ele em “Entrar com código”.</p>
    <label className="e-field">Criar grupo<input value={groupName} maxLength={60}
      placeholder="ex.: Frangada da firma" onChange={e => setGroupName(e.target.value)} /></label>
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
  </section>;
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

function ChallengeCard({ challenge: c, meId, today, trainedToday, busy, run, isAdmin }: {
  challenge: ChallengeView; meId: string; today: string; trainedToday: boolean;
  busy: boolean; isAdmin: boolean;
  run: (fn: () => Promise<unknown>, after?: () => void) => Promise<void>;
}) {
  const [goal, setGoal] = useState(c.myParticipation?.weeklyGoal ?? 3);
  const [team, setTeam] = useState(c.myParticipation?.teamName ?? '');
  const checkedToday = c.recentCheckins.some(k => k.userId === meId && k.localDate === today && !k.invalidated);
  return <div className="competition-challenge">
    <header><strong>{c.title}</strong>
      <span>{CHALLENGE_MODE_LABELS[c.mode]} · {fmtDay(c.startsOn)} a {fmtDay(c.endsOn)}
        {c.status === 'aguardando' ? ' · ainda não começou' : c.status === 'encerrado' ? ' · encerrado' : ''}</span></header>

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
      : <ol className="competition-ranking" aria-label="Ranking do desafio">
          {c.standings.map((r, i) => <li key={r.userId} data-me={r.userId === meId || undefined}>
            <span>{i + 1}º {r.person.displayName}{r.teamName ? ` · ${r.teamName}` : ''}
              <small> {r.workouts}/{r.expected} treinos · meta {r.weeklyGoal}x/semana{r.restDays ? ` · ${r.restDays} descanso` : ''}</small></span>
            <strong>{r.percent}%</strong>
          </li>)}
        </ol>}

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
        ? <span className="e-muted">Check-in de hoje feito. É um por dia: constância ganha, excesso não.</span>
        : <>
            <Button variant="app" size="touch" disabled={busy}
              onClick={() => void run(() => checkinChallenge({
                data: { challengeId: c.id, localDate: today, kind: 'treino', source: trainedToday ? 'app' : 'manual' },
              }))}>
              <Check />{trainedToday ? 'Check-in do treino de hoje' : 'Treinei hoje (manual)'}
            </Button>
            <Button variant="tool" size="touch" disabled={busy}
              onClick={() => void run(() => checkinChallenge({
                data: { challengeId: c.id, localDate: today, kind: 'descanso', source: 'manual' },
              }))}>Descanso planejado</Button>
          </>}
      <Button variant="tool" size="touch" disabled={busy}
        onClick={() => { if (window.confirm('Sair do desafio? Seu ranking some.')) void run(() => leaveChallenge({ data: { challengeId: c.id } })); }}>
        Sair do desafio</Button>
    </div>}

    {c.recentCheckins.length > 0 && <details className="competition-checkins" open>
      <summary>Check-ins recentes · comenta e reage</summary>
      <p className="e-muted">Quem é do grupo ou amigo de quem fez o check-in pode comentar e reagir. Provocação com carinho: o Rael tá de olho.</p>
      {c.recentCheckins.map(k => <CheckinThread key={k.id} checkin={k} meId={meId}
        busy={busy} run={run} isAdmin={isAdmin} />)}
    </details>}
  </div>;
}

function CheckinThread({ checkin: k, meId, busy, run, isAdmin }: {
  checkin: RecentCheckin; meId: string; busy: boolean; isAdmin: boolean;
  run: (fn: () => Promise<unknown>, after?: () => void) => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const [reported, setReported] = useState<Record<string, boolean>>({});
  const canModerate = (authorId: string) => authorId === meId || k.userId === meId || isAdmin;
  return <div className="competition-checkin">
    <div className="social-person">
      <div><strong>{k.person.displayName}</strong>
        <span>{fmtDay(k.localDate)} · {k.kind === 'treino' ? 'treino' : 'descanso'}
          {k.source !== 'manual' ? ` · ${k.source}` : ''}
          {k.invalidated ? ` · invalidado${k.invalidatedReason ? `: ${k.invalidatedReason}` : ''}` : ''}</span></div>
      <div className="social-actions">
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
        {REACTION_KINDS.map(kind => <Button key={kind} variant="tool" size="touch" disabled={busy}
          data-active={k.reactions.mine === kind || undefined}
          aria-pressed={k.reactions.mine === kind}
          onClick={() => void run(() => reactCheckin({ data: { checkinId: k.id, kind } }))}>
          {REACTION_LABELS[kind]}{k.reactions.counts[kind] ? ` ${k.reactions.counts[kind]}` : ''}
        </Button>)}
      </div>
      {k.comments.map(cm => <div className="social-person competition-comment" key={cm.id}>
        <div><strong>{cm.person.displayName}</strong><span>{cm.text}</span></div>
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
          <input aria-label={`Comentar no check-in de ${k.person.displayName}`} value={draft} maxLength={200} placeholder={`Comenta aí, ${k.person.displayName.split(' ')[0]} merece…`}
            onChange={e => setDraft(e.target.value)} />
        </label>
        <Button type="submit" variant="tool" size="touch" disabled={busy || !draft.trim()}>
          <Send />Comentar</Button>
      </form>
      {k.comments.length === 0 && <p className="e-muted"><MessageCircle aria-hidden /> Ninguém comentou ainda. Seja a primeira provocação do bem.</p>}
    </>}
  </div>;
}
