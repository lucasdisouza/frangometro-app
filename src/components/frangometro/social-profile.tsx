import { useCallback, useEffect, useState } from 'react';
import { Award, Ban, Check, Flag, Share2, Trophy, UserPlus, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from './electric-parts';
import { initialsOf } from './frangada-rules';
import { readAvatar } from './avatar';
import { PROFILE_RELATION_LABELS, STATUS_LABELS, type ProfileRelation, type StatusKind } from '@/lib/social-profile-rules';
import { getSocialProfile, reportSocial, socialFriendAction } from '@/lib/social.functions';
import { createGroupInvite } from '@/lib/competition.functions';
import { inviteMessage } from '@/lib/social-growth';

// Perfil social ao tocar numa pessoa (amigo, membro da granja, pedido,
// ranking, feed): foto, nome, @, bio, relação, conquistas e últimos
// check-ins. Quem pode ver é trava do servidor (social-profile-rules):
// amigo, pedido pendente, grupo dividido ou buscável; bloqueado/pausado
// não abre. Peso, dieta, carga e localização nunca aparecem aqui.

export type SocialPerson = {
  userId: string; username: string; displayName: string;
  bio?: string; avatarUrl?: string | null; paused?: boolean;
};

export function PersonAvatar({ person, size }: { person: SocialPerson; size?: 'sm' | 'lg' }) {
  if (person.avatarUrl) {
    return <img className="frangada-avatar frangada-avatar-photo" data-size={size}
      src={person.avatarUrl} alt={`Foto de ${person.displayName}`} loading="lazy" decoding="async" />;
  }
  return <span className="frangada-avatar" data-size={size} aria-hidden="true">
    {initialsOf(person.displayName)}
  </span>;
}

/** Nome+foto clicáveis: tocar abre o perfil. Alvo grande, sem espremer. */
export function PersonTap({ person, onOpen, children }: {
  person: SocialPerson;
  onOpen: (userId: string) => void;
  children?: React.ReactNode;
}) {
  return <button type="button" className="social-person-tap"
    aria-label={`Ver perfil de ${person.displayName} (@${person.username})`}
    onClick={() => onOpen(person.userId)}>
    {children}
  </button>;
}

type ProfileView = SocialPerson & {
  bio: string; relation: ProfileRelation;
  status: StatusKind | null;
  sharedGroups: { id: string; name: string }[];
  achievements: {
    workouts: number; restDays: number; streak: number;
    badges: { id: string; label: string; hint: string }[];
  } | null;
  seasons: { challengesJoined: number; challengesFinished: number; titles: string[] } | null;
  mutualFriends: { userId: string; username: string; displayName: string }[];
  inviteGroups: { id: string; name: string }[];
  recentPosts: { id: string; kind: string; text: string; createdAt: string; photoUrl: string | null }[];
  friendsCount: number | null;
  memberSince: string;
};

export function SocialProfileSheet({ userId, today, onClose, onChanged }: {
  userId: string | null;
  today: string;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const [profile, setProfile] = useState<ProfileView | null>(null);
  const [state, setState] = useState<'carregando' | 'ok' | 'indisponivel' | 'erro'>('carregando');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async (id: string) => {
    setState('carregando'); setProfile(null); setNotice('');
    try {
      const r = await getSocialProfile({ data: { userId: id, today } });
      if (r.profile) { setProfile(r.profile as ProfileView); setState('ok'); }
      else setState('indisponivel');
    } catch { setState('erro'); }
  }, [today]);

  useEffect(() => { if (userId) void load(userId); }, [userId, load]);

  const act = async (action: 'pedir' | 'aceitar' | 'recusar' | 'desfazer' | 'bloquear') => {
    if (!profile) return;
    if (action === 'bloquear' && !window.confirm(
      `Bloquear @${profile.username}? Vocês somem um pro outro, sem aviso. Dá pra desbloquear depois em Amigos.`)) return;
    if (action === 'desfazer' && profile.relation === 'amigo' && !window.confirm(
      `Desfazer a amizade com @${profile.username}?`)) return;
    setBusy(true); setNotice('');
    try {
      await socialFriendAction({ data: { targetUserId: profile.userId, action } });
      onChanged?.();
      if (action === 'bloquear') { onClose(); return; }
      await load(profile.userId);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Não deu agora. Tente de novo.');
    } finally { setBusy(false); }
  };

  const [inviteNotice, setInviteNotice] = useState('');
  const inviteToGroup = async (group: { id: string; name: string }) => {
    if (!profile) return;
    setBusy(true); setInviteNotice('');
    try {
      const r = await createGroupInvite({ data: { groupId: group.id } });
      const text = inviteMessage(group.name, r.code);
      if (navigator.share) { await navigator.share({ text }).catch(() => undefined); setInviteNotice(`Convite de "${group.name}" pronto pra mandar (código ${r.code}, vale 7 dias).`); }
      else { await navigator.clipboard?.writeText(text); setInviteNotice(`Convite de "${group.name}" copiado (código ${r.code}, vale 7 dias). Cola onde quiser mandar.`); }
    } catch { setInviteNotice('Não consegui gerar o convite agora.'); }
    finally { setBusy(false); }
  };

  const report = async () => {
    if (!profile) return;
    setBusy(true);
    try {
      await reportSocial({ data: { targetKind: 'perfil', targetId: profile.userId, category: 'outro' } });
      setNotice('Denúncia registrada. Obrigado por avisar.');
    } catch { setNotice('Não consegui registrar a denúncia agora.'); }
    finally { setBusy(false); }
  };

  const a = profile?.achievements;
  return <Sheet title="Perfil" open={!!userId} close={onClose} className="social-profile-sheet">
    {state === 'carregando' && <p className="e-muted">Abrindo o perfil…</p>}
    {state === 'indisponivel' && <div className="social-explain">
      <p><strong>Perfil não disponível.</strong></p>
      <p>A pessoa pode ter pausado o social, ou vocês ainda não têm relação aqui dentro. Perfil só abre pra amigo, pedido pendente, quem divide grupo ou quem ligou “podem me achar pelo @”.</p>
    </div>}
    {state === 'erro' && <div className="social-explain">
      <p role="alert">Não consegui abrir o perfil agora.</p>
      {userId && <Button variant="tool" size="touch" className="e-wide e-outline"
        onClick={() => void load(userId)}>Tentar de novo</Button>}
    </div>}
    {state === 'ok' && profile && <div className="social-profile">
      <div className="social-profile-head">
        <PersonAvatar person={profile.relation === 'eu' && !profile.avatarUrl
          ? { ...profile, avatarUrl: readAvatar() || null } : profile} size="lg" />
        <div className="social-profile-who">
          <strong>{profile.displayName}</strong>
          <span>@{profile.username}</span>
          <span className="social-profile-relation">{PROFILE_RELATION_LABELS[profile.relation]}</span>
          {profile.status && <span className="social-profile-status">{STATUS_LABELS[profile.status]}</span>}
        </div>
      </div>
      {profile.bio
        ? <p className="social-profile-bio">{profile.bio}</p>
        : <p className="e-muted">Sem bio por aqui. O treino fala por si.</p>}
      <p className="e-muted">
        Na granja desde {new Date(profile.memberSince).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
        {profile.friendsCount !== null && <> · {profile.friendsCount} {profile.friendsCount === 1 ? 'amigo' : 'amigos'}</>}
      </p>
      {profile.sharedGroups.length > 0 && <p className="social-profile-groups">
        <Users aria-hidden /> Vocês dividem: {profile.sharedGroups.map(g => g.name).join(' · ')}
      </p>}
      {profile.mutualFriends.length > 0 && <p className="e-muted">
        Amigos em comum: {profile.mutualFriends.map(f => `${f.displayName} (@${f.username})`).join(' · ')}
      </p>}

      <section aria-label="Conquistas">
        <span className="e-label"><Trophy aria-hidden /> CONQUISTAS NA GRANJA</span>
        {!a
          ? <p className="e-muted">Conquistas escondidas pela privacidade da pessoa. Cada um mostra o que quer.</p>
          : a.workouts + a.restDays === 0
          ? <p className="e-muted">{profile.sharedGroups.length > 0
              ? 'Ainda sem check-in em desafio. O primeiro é o que o sofá mais teme.'
              : 'Conquistas de desafio aparecem quando vocês dividirem um grupo. Constância primeiro, troféu depois.'}</p>
          : <>
            <div className="social-profile-stats">
              <div><strong>{a.workouts}</strong><span>treinos</span></div>
              <div><strong>{a.restDays}</strong><span>descansos</span></div>
              <div><strong>{a.streak}</strong><span>dias seguidos</span></div>
            </div>
            {a.badges.length > 0 && <ul className="social-profile-badges">
              {a.badges.map(b => <li key={b.id}><Award aria-hidden /><span><strong>{b.label}</strong><small>{b.hint}</small></span></li>)}
            </ul>}
          </>}
        {profile.seasons && profile.seasons.challengesJoined > 0 && <div className="social-profile-seasons">
          <p className="e-muted" style={{ margin: 0 }}>
            Temporadas: {profile.seasons.challengesJoined} {profile.seasons.challengesJoined === 1 ? 'desafio' : 'desafios'}
            {' · '}{profile.seasons.challengesFinished} {profile.seasons.challengesFinished === 1 ? 'terminado' : 'terminados'}
          </p>
          {profile.seasons.titles.length > 0 && <ul className="social-profile-badges">
            {profile.seasons.titles.map(t => <li key={t}><Trophy aria-hidden /><span><strong>{t}</strong></span></li>)}
          </ul>}
        </div>}
      </section>

      {profile.recentPosts.length > 0 && <section aria-label="Últimos check-ins">
        <span className="e-label">ÚLTIMOS CHECK-INS</span>
        {profile.recentPosts.map(post => <article className="social-post" key={post.id}>
          {post.photoUrl && <img className="frangada-post-photo" src={post.photoUrl}
            alt={`Foto do check-in de ${profile.displayName}`} loading="lazy" decoding="async" />}
          <p>{post.text}</p>
          <small className="e-muted">{new Date(post.createdAt).toLocaleDateString('pt-BR')}
            {post.kind === 'treino' ? ' · check-in de treino' : ''}</small>
        </article>)}
      </section>}

      {profile.inviteGroups.length > 0 && <section aria-label="Convidar para grupo">
        <span className="e-label"><Users aria-hidden /> CONVIDAR PRA SUA GRANJA</span>
        <div className="social-actions social-profile-actions">
          {profile.inviteGroups.map(g => <Button key={g.id} variant="tool" size="touch" disabled={busy}
            onClick={() => void inviteToGroup(g)}><Share2 />Convidar pra {g.name}</Button>)}
        </div>
        {inviteNotice && <p role="status" className="social-warn">{inviteNotice}</p>}
      </section>}

      <p className="e-muted">Peso, dieta, carga e localização nunca aparecem no perfil. Só o que a pessoa posta e os check-ins dos grupos que vocês dividem.</p>
      {notice && <p role="status" className="social-warn">{notice}</p>}

      {profile.relation !== 'eu' && <div className="social-actions social-profile-actions">
        {profile.relation === 'pedido-recebido' && <>
          <Button variant="app" size="touch" disabled={busy} onClick={() => void act('aceitar')}><Check />Aceitar amizade</Button>
          <Button variant="tool" size="touch" disabled={busy} onClick={() => void act('recusar')}><X />Recusar</Button>
        </>}
        {(profile.relation === 'grupo' || profile.relation === 'buscavel') &&
          <Button variant="app" size="touch" disabled={busy} onClick={() => void act('pedir')}><UserPlus />Pedir amizade</Button>}
        {profile.relation === 'pedido-enviado' &&
          <Button variant="tool" size="touch" disabled={busy} onClick={() => void act('desfazer')}>Cancelar pedido</Button>}
        {profile.relation === 'amigo' &&
          <Button variant="tool" size="touch" disabled={busy} onClick={() => void act('desfazer')}>Desfazer amizade</Button>}
        <Button variant="tool" size="touch" disabled={busy}
          aria-label={`Bloquear @${profile.username}`} onClick={() => void act('bloquear')}><Ban />Bloquear</Button>
        <Button variant="tool" size="touch" disabled={busy}
          aria-label={`Denunciar @${profile.username}`} onClick={() => void report()}><Flag />Denunciar</Button>
      </div>}
    </div>}
  </Sheet>;
}
