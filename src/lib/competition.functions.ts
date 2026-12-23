import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { cleanSocialText, sensitiveWarnings } from '@/components/frangometro/social-rules';
import {
  CHALLENGE_DURATIONS, CHALLENGE_MODES, CHALLENGE_TITLE_MAX,
  CHECKIN_COMMENT_MAX, CHECKIN_REACTION_KINDS, GROUP_NAME_MAX,
  challengeEnd, challengeStatus, checkinReactionSummary, cleanCheckinComment,
  cleanTeamName, cooperativeProgress,
  dateKey, standings, teamStandings, validWeeklyGoal,
  type Challenge, type Checkin, type Participant,
} from './competition-rules';
import { validCheckinPhotoPath } from '@/components/frangometro/frangada-rules';
import { achievementsFor, checkinStreak } from './social-retention';
import { validSocialAvatarPath } from './social-profile-rules';

// Competição (fase 2): grupos privados por convite + desafios de constância,
// cooperativo e equipes. RLS da migration 20261223000200 é a fronteira;
// service role só no resgate de convite de grupo (hash ilegível por RLS),
// igual ao convite de amizade. Check-in não carrega dado de saúde nenhum.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
const db = (ctx: { supabase: unknown }): Db => ctx.supabase as Db;
const PROFILE_COLS = 'user_id, username, display_name, bio, avatar_path, discoverable, paused';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pub = (p: any, avatarUrl: string | null = null) => p && ({
  userId: p.user_id, username: p.username, displayName: p.display_name,
  bio: p.bio, discoverable: p.discoverable, paused: p.paused, avatarUrl,
});

async function requireActiveProfile(s: Db, uid: string) {
  const { data } = await s.from('social_profiles').select(PROFILE_COLS)
    .eq('user_id', uid).maybeSingle();
  if (!data) throw new Error('Ative seu perfil social primeiro.');
  if (data.paused) throw new Error('Seu social está pausado. Despause para competir.');
  return data;
}
async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const newCode = () => {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint8Array(9))]
    .map(b => alphabet[b % alphabet.length]).join('');
};

export const getCompetitionState = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth]).handler(async ({ context }) => {
    const me = context.userId; const s = db(context);
    // Perfil, grupos e bloqueios não dependem entre si: uma rodada só.
    const blocksPromise = import('@/integrations/supabase/client.server')
      .then(async ({ supabaseAdmin }) => {
        const { data } = await (supabaseAdmin as Db).from('blocks')
          .select('blocker_id, blocked_id').or(`blocker_id.eq.${me},blocked_id.eq.${me}`);
        return data ?? [];
      }).catch(() => []);
    const [{ data: myProfile }, { data: myMemberships }] = await Promise.all([
      s.from('social_profiles').select('user_id, paused').eq('user_id', me).maybeSingle(),
      s.from('social_group_members').select('group_id, role').eq('user_id', me),
    ]);
    if (!myProfile || myProfile.paused) return { groups: [] };
    if (!myMemberships?.length) return { groups: [] };
    const groupIds = myMemberships.map((m: Db) => m.group_id);
    const [{ data: groups }, { data: members }, { data: challenges }] = await Promise.all([
      s.from('social_groups').select('id, owner_id, name, description, created_at')
        .in('id', groupIds).order('created_at', { ascending: false }),
      s.from('social_group_members').select('group_id, user_id, role').in('group_id', groupIds),
      s.from('challenges')
        .select('id, group_id, creator_id, title, mode, starts_on, ends_on, cooperative_target_percent')
        .in('group_id', groupIds).order('starts_on', { ascending: false }).limit(50),
    ]);
    const challengeIds = (challenges ?? []).map((c: Db) => c.id);
    const [{ data: participants }, { data: checkins }] = challengeIds.length
      ? await Promise.all([
          s.from('challenge_participants')
            .select('challenge_id, user_id, weekly_goal, team_name').in('challenge_id', challengeIds),
          s.from('challenge_checkins')
            .select('id, challenge_id, user_id, local_date, kind, source, invalidated_at, invalidated_reason, photo_path, photo_hidden_at')
            .in('challenge_id', challengeIds).order('local_date', { ascending: false }).limit(2000),
        ])
      : [{ data: [] }, { data: [] }];
    const checkinIds = (checkins ?? []).map((k: Db) => k.id);
    const [{ data: checkinComments }, { data: checkinReactions }] = checkinIds.length
      ? await Promise.all([
          s.from('challenge_checkin_comments')
            .select('id, checkin_id, author_id, text, created_at')
            .in('checkin_id', checkinIds).is('deleted_at', null)
            .order('created_at', { ascending: true }).limit(500),
          s.from('challenge_checkin_reactions')
            .select('checkin_id, user_id, kind').in('checkin_id', checkinIds),
        ])
      : [{ data: [] }, { data: [] }];
    const userIds = [...new Set([
      ...(members ?? []).map((m: Db) => m.user_id),
      ...(participants ?? []).map((p: Db) => p.user_id),
      ...(checkinComments ?? []).map((c: Db) => c.author_id),
    ])];
    // Quem divide grupo comigo aparece (nome, @, foto) mesmo sem amizade:
    // o RLS de social_profiles só conhece amigo/buscável, então a leitura é
    // via service role com trava explícita — só gente dos meus grupos,
    // bloqueado de qualquer lado fora, pausado fora pros outros (filtro
    // abaixo), foto só com URL assinada de 10 min.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const admin = supabaseAdmin as Db;
    const [{ data: profiles }, blockRows] = await Promise.all([
      userIds.length
        ? admin.from('social_profiles').select(PROFILE_COLS).in('user_id', userIds)
        : Promise.resolve({ data: [] }),
      blocksPromise,
    ]);
    const blockedIds = new Set((blockRows ?? []).map((b: Db) =>
      b.blocker_id === me ? b.blocked_id : b.blocker_id));
    const visibleProfiles = (profiles ?? []).filter((p: Db) => p.user_id === me || !blockedIds.has(p.user_id));
    const avatarPaths = visibleProfiles
      .filter((p: Db) => p.avatar_path && validSocialAvatarPath(p.avatar_path, p.user_id)
        && (p.user_id === me || !p.paused))
      .map((p: Db) => p.avatar_path as string);
    const today = dateKey(new Date());
    const roleOf = new Map(myMemberships.map((m: Db) => [m.group_id, m.role]));
    // Foto de prova: URL assinada só para quem pode ver. Denunciada
    // (oculta) só dono e admin do grupo enxergam, para revisar.
    const groupOfChallenge = new Map((challenges ?? []).map((c: Db) => [c.id, c.group_id]));
    const photoVisibleToMe = (k: Db) => !!k.photo_path
      && (!k.photo_hidden_at || k.user_id === me
        || roleOf.get(groupOfChallenge.get(k.challenge_id)) === 'admin');
    const photoPaths = [...new Set((checkins ?? []).filter(photoVisibleToMe)
      .map((k: Db) => k.photo_path as string))];
    // Assinar avatar e foto de prova ao mesmo tempo, não em fila.
    const [avatarSigned, photoSigned] = await Promise.all([
      avatarPaths.length
        ? admin.storage.from('social-media').createSignedUrls(avatarPaths, 600)
        : Promise.resolve({ data: [] }),
      photoPaths.length
        ? s.storage.from('social-media').createSignedUrls(photoPaths, 600)
        : Promise.resolve({ data: [] }),
    ]);
    const avatarUrlOf = new Map<string, string>();
    for (const item of avatarSigned.data ?? []) {
      if (item.signedUrl && item.path) avatarUrlOf.set(item.path, item.signedUrl);
    }
    const photoUrlOf = new Map<string, string>();
    for (const item of photoSigned.data ?? []) {
      if (item.signedUrl && item.path) photoUrlOf.set(item.path, item.signedUrl);
    }
    const byId = new Map<string, Db>(visibleProfiles.map((p: Db) => [
      p.user_id, pub(p, p.avatar_path ? avatarUrlOf.get(p.avatar_path) ?? null : null),
    ]));

    return {
      groups: (groups ?? []).map((g: Db) => ({
        id: g.id, name: g.name, description: g.description, ownerId: g.owner_id,
        myRole: roleOf.get(g.id) ?? 'membro',
        // Lista de membros da Granja: bloqueado/identidade apagada já some
        // pelo RLS (person null); pausado some pros outros, igual ao ranking.
        members: (members ?? []).filter((m: Db) => m.group_id === g.id)
          .map((m: Db) => ({ person: byId.get(m.user_id) ?? null, role: m.role }))
          .filter((m: Db) => m.person && (m.person.userId === me || !m.person.paused)),
        challenges: (challenges ?? []).filter((c: Db) => c.group_id === g.id).map((c: Db) => {
          const challenge: Challenge = {
            id: c.id, groupId: c.group_id, title: c.title, mode: c.mode,
            startsOn: c.starts_on, endsOn: c.ends_on,
            cooperativeTargetPercent: c.cooperative_target_percent,
          };
          const parts: Participant[] = (participants ?? [])
            .filter((p: Db) => p.challenge_id === c.id)
            // Pausado some do ranking dos outros (privacidade vence a competição).
            .filter((p: Db) => p.user_id === me || (byId.get(p.user_id) && !byId.get(p.user_id).paused))
            .map((p: Db) => ({
              challengeId: p.challenge_id, userId: p.user_id,
              weeklyGoal: p.weekly_goal, teamName: p.team_name,
            }));
          const checks: Checkin[] = (checkins ?? [])
            .filter((k: Db) => k.challenge_id === c.id)
            .map((k: Db) => ({
              id: k.id, challengeId: k.challenge_id, userId: k.user_id,
              localDate: k.local_date, kind: k.kind, source: k.source,
              invalidated: !!k.invalidated_at,
              hasPhoto: !!k.photo_path && !k.photo_hidden_at,
            }));
          const rows = standings(challenge, parts, checks)
            .map(r => ({
              ...r, person: byId.get(r.userId) ?? null,
              achievements: achievementsFor(r),
              streak: checkinStreak(
                checks.filter(k => k.userId === r.userId && !k.invalidated).map(k => k.localDate),
                today),
            }))
            .filter(r => r.person);
          const mine = parts.find(p => p.userId === me) ?? null;
          return {
            ...challenge, status: challengeStatus(challenge, today),
            myParticipation: mine ? { weeklyGoal: mine.weeklyGoal, teamName: mine.teamName } : null,
            standings: rows,
            cooperative: cooperativeProgress(rows, challenge.cooperativeTargetPercent),
            teams: teamStandings(rows),
            // Calendário da Granja: todos os dias do desafio, recorte leve
            // (sem comentários/reações). Privacidade: perfil pausado de outra
            // pessoa some, bloqueado/apagado já não tem perfil visível, foto
            // oculta por denúncia ou de check-in invalidado nunca ganha URL
            // aqui — revisão de foto continua na lista de check-ins recentes.
            calendarCheckins: (checkins ?? [])
              .filter((k: Db) => k.challenge_id === c.id
                && k.local_date >= c.starts_on && k.local_date <= c.ends_on
                && (k.user_id === me || (byId.get(k.user_id) && !byId.get(k.user_id).paused)))
              .map((k: Db) => ({
                userId: k.user_id, localDate: k.local_date, kind: k.kind,
                invalidated: !!k.invalidated_at,
                photoUrl: k.photo_path && !k.photo_hidden_at && !k.invalidated_at
                  ? photoUrlOf.get(k.photo_path) ?? null : null,
              })),
            recentCheckins: (checkins ?? []).filter((k: Db) => k.challenge_id === c.id)
              .slice(0, 30).map((k: Db) => ({
                id: k.id, userId: k.user_id, localDate: k.local_date, kind: k.kind,
                source: k.source, invalidated: !!k.invalidated_at,
                invalidatedReason: k.invalidated_reason,
                hasPhoto: !!k.photo_path, photoHidden: !!k.photo_hidden_at,
                photoUrl: photoVisibleToMe(k) ? photoUrlOf.get(k.photo_path) ?? null : null,
                person: byId.get(k.user_id) ?? null,
                comments: (checkinComments ?? [])
                  .filter((cm: Db) => cm.checkin_id === k.id)
                  .map((cm: Db) => ({
                    id: cm.id, text: cm.text, createdAt: cm.created_at,
                    person: byId.get(cm.author_id) ?? null,
                  })).filter((cm: Db) => cm.person).slice(-30),
                reactions: checkinReactionSummary(
                  (checkinReactions ?? []).map((r: Db) => ({
                    checkinId: r.checkin_id, userId: r.user_id, kind: r.kind,
                  })), k.id, me),
              })).filter((k: Db) => k.person),
          };
        }),
      })),
    };
  });

export const createSocialGroup = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    name: z.string().min(1).max(GROUP_NAME_MAX), description: z.string().max(160).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context); await requireActiveProfile(s, context.userId);
    const name = cleanSocialText(data.name, GROUP_NAME_MAX);
    const warnings = sensitiveWarnings(`${name} ${data.description ?? ''}`);
    if (warnings.length) throw new Error(`Tire do grupo: ${warnings.join(', ')}.`);
    const { data: groupId, error } = await s.rpc('create_social_group', {
      p_name: name, p_description: cleanSocialText(data.description ?? '', 160),
    });
    if (error) throw new Error(error.message?.includes('rate_limit')
      ? 'Muitos grupos seguidos. Tente de novo daqui a pouco.' : 'Não consegui criar o grupo.');
    return { groupId };
  });

export const createGroupInvite = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ groupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context); await requireActiveProfile(s, context.userId);
    const code = newCode();
    const { error } = await s.from('social_group_invites').insert({
      code_hash: await sha256Hex(code), group_id: data.groupId, owner_id: context.userId,
    });
    if (error) throw new Error('Só admin do grupo gera convite.');
    return { code, expiresInDays: 7, maxUses: 20 };
  });

export const redeemGroupInvite = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: z.string().min(6).max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId;
    await requireActiveProfile(db(context), me);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const admin = supabaseAdmin as Db;
    const { data: invite } = await admin.from('social_group_invites')
      .select('code_hash, group_id, owner_id, expires_at, max_uses, uses, revoked_at')
      .eq('code_hash', await sha256Hex(data.code.trim().toUpperCase())).maybeSingle();
    if (!invite || invite.revoked_at || new Date(invite.expires_at) < new Date()
        || invite.uses >= invite.max_uses) throw new Error('Convite inválido ou vencido.');
    const { data: already } = await admin.from('social_group_members')
      .select('user_id').match({ group_id: invite.group_id, user_id: me }).maybeSingle();
    if (already) return { ok: true, alreadyMember: true };
    const { data: group } = await admin.from('social_groups')
      .select('owner_id').eq('id', invite.group_id).maybeSingle();
    if (!group) throw new Error('Convite inválido ou vencido.');
    const { data: profiles } = await admin.from('social_profiles')
      .select('user_id, paused')
      .in('user_id', [...new Set([invite.owner_id, group.owner_id])]);
    if ((profiles ?? []).length < new Set([invite.owner_id, group.owner_id]).size
        || profiles.some((x: Db) => x.paused)) {
      throw new Error('Convite inválido ou vencido.');
    }
    const { data: blocked } = await admin.from('blocks').select('blocker_id')
      .or(`and(blocker_id.eq.${me},blocked_id.eq.${invite.owner_id}),and(blocker_id.eq.${invite.owner_id},blocked_id.eq.${me}),and(blocker_id.eq.${me},blocked_id.eq.${group.owner_id}),and(blocker_id.eq.${group.owner_id},blocked_id.eq.${me})`)
      .limit(1);
    if (blocked?.length) throw new Error('Convite inválido ou vencido.');
    const { data: consumed } = await admin.from('social_group_invites')
      .update({ uses: invite.uses + 1 }).eq('code_hash', invite.code_hash)
      .eq('uses', invite.uses).lt('uses', invite.max_uses)
      .is('revoked_at', null).gt('expires_at', new Date().toISOString())
      .select('code_hash');
    if (!consumed?.length) throw new Error('Convite inválido ou vencido.');
    const { error } = await admin.from('social_group_members')
      .insert({ group_id: invite.group_id, user_id: me, role: 'membro' });
    if (error) throw new Error('Não consegui entrar no grupo.');
    return { ok: true, alreadyMember: false };
  });


async function wipeMyChallengeData(s: Db, me: string, challengeIds: string[]) {
  if (!challengeIds.length) return;
  const { data: mine } = await s.from('challenge_checkins')
    .select('id, photo_path').eq('user_id', me).in('challenge_id', challengeIds);
  const ids = (mine ?? []).map((k: Db) => k.id);
  const { data: allCheckins } = await s.from('challenge_checkins')
    .select('id').in('challenge_id', challengeIds);
  const allIds = (allCheckins ?? []).map((k: Db) => k.id);
  if (allIds.length) {
    await s.from('challenge_checkin_comments').delete()
      .eq('author_id', me).in('checkin_id', allIds);
    await s.from('challenge_checkin_reactions').delete()
      .eq('user_id', me).in('checkin_id', allIds);
  }
  if (ids.length) {
    await s.from('challenge_checkin_comments').delete().in('checkin_id', ids);
    await s.from('challenge_checkin_reactions').delete().in('checkin_id', ids);
  }
  await s.from('challenge_checkins').delete().eq('user_id', me)
    .in('challenge_id', challengeIds);
  await s.from('challenge_participants').delete().eq('user_id', me)
    .in('challenge_id', challengeIds);
  const photos = (mine ?? []).map((k: Db) => k.photo_path).filter(Boolean);
  if (photos.length) await s.storage.from('social-media').remove(photos);
}

export const leaveSocialGroup = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ groupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context); const me = context.userId;
    const { data: group } = await s.from('social_groups')
      .select('owner_id').eq('id', data.groupId).maybeSingle();
    if (!group) throw new Error('Grupo não encontrado.');
    if (group.owner_id === me) {
      throw new Error('Quem criou o grupo não sai: apague o grupo ou passe o bastão.');
    }
    const { data: challenges } = await s.from('challenges')
      .select('id').eq('group_id', data.groupId);
    await wipeMyChallengeData(s, me, (challenges ?? []).map((c: Db) => c.id));
    const { data: rows } = await s.from('social_group_members')
      .delete().match({ group_id: data.groupId, user_id: me }).select('user_id');
    if (!rows?.length) throw new Error('Você não está nesse grupo.');
    return { ok: true };
  });

export const deleteSocialGroup = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ groupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context);
    const { data: challenges } = await s.from('challenges')
      .select('id').eq('group_id', data.groupId);
    const ids = (challenges ?? []).map((c: Db) => c.id);
    const { data: checkins } = ids.length
      ? await s.from('challenge_checkins').select('photo_path')
          .in('challenge_id', ids).not('photo_path', 'is', null)
      : { data: [] };
    const { data: rows } = await s.from('social_groups')
      .delete().eq('id', data.groupId).eq('owner_id', context.userId).select('id');
    if (!rows?.length) throw new Error('Só quem criou apaga o grupo.');
    const photos = (checkins ?? []).map((k: Db) => k.photo_path).filter(Boolean);
    if (photos.length) {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      await (supabaseAdmin as Db).storage.from('social-media').remove(photos);
    }
    return { ok: true };
  });

export const createChallenge = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    groupId: z.string().uuid(), title: z.string().min(1).max(CHALLENGE_TITLE_MAX),
    mode: z.enum(CHALLENGE_MODES as [string, ...string[]]),
    startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    durationDays: z.number().refine(n => (CHALLENGE_DURATIONS as readonly number[]).includes(n)),
    cooperativeTargetPercent: z.number().int().min(10).max(100).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context); await requireActiveProfile(s, context.userId);
    const today = dateKey(new Date());
    if (data.startsOn < today) throw new Error('O desafio começa hoje ou depois.');
    const title = cleanSocialText(data.title, CHALLENGE_TITLE_MAX);
    const warnings = sensitiveWarnings(title);
    if (warnings.length) throw new Error(`Tire do título: ${warnings.join(', ')}.`);
    const { data: row, error } = await s.from('challenges').insert({
      group_id: data.groupId, creator_id: context.userId, title, mode: data.mode,
      starts_on: data.startsOn, ends_on: challengeEnd(data.startsOn, data.durationDays),
      cooperative_target_percent: data.cooperativeTargetPercent ?? 80,
    }).select('id').single();
    if (error) throw new Error(error.message?.includes('rate_limit')
      ? 'Muitos desafios seguidos. Tente de novo daqui a pouco.'
      : 'Só admin do grupo cria desafio.');
    return { challengeId: row.id };
  });

export const joinChallenge = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    challengeId: z.string().uuid(), weeklyGoal: z.number().int(),
    teamName: z.string().max(30).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const s = db(context);
    await requireActiveProfile(s, me);
    if (!validWeeklyGoal(data.weeklyGoal)) throw new Error('Meta semanal é de 1 a 7 treinos.');
    const teamName = cleanTeamName(data.teamName);
    const { error } = await s.from('challenge_participants').insert({
      challenge_id: data.challengeId, user_id: me,
      weekly_goal: data.weeklyGoal, team_name: teamName,
    });
    if (!error) return { ok: true };
    if (error.code === '23505') {
      // Já dentro: ajustar meta/equipe só antes de começar (RLS trava depois).
      const { data: rows } = await s.from('challenge_participants')
        .update({ weekly_goal: data.weeklyGoal, team_name: teamName })
        .match({ challenge_id: data.challengeId, user_id: me }).select('user_id');
      if (rows?.length) return { ok: true };
      throw new Error('Meta e equipe travam quando o desafio começa.');
    }
    throw new Error('Não consegui entrar: precisa ser do grupo e, em equipes, escolher um time.');
  });

export const leaveChallenge = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ challengeId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await wipeMyChallengeData(db(context), context.userId, [data.challengeId]);
    return { ok: true };
  });

export const checkinChallenge = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    challengeId: z.string().uuid(),
    localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    kind: z.enum(['treino', 'descanso']),
    source: z.enum(['app', 'manual', 'hevy', 'strava']).optional(),
    photoPath: z.string().max(120).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context); await requireActiveProfile(s, context.userId);
    if (data.photoPath && data.kind !== 'treino') {
      throw new Error('Foto de prova é só no check-in de treino.');
    }
    if (data.photoPath
        && !validCheckinPhotoPath(data.photoPath, context.userId) && !(data.photoPath as string).startsWith(`${context.userId}/checkins/`)) {
      throw new Error('Foto inválida. Tenta de novo.');
    }
    const { error } = await s.from('challenge_checkins').insert({
      challenge_id: data.challengeId, user_id: context.userId,
      local_date: data.localDate, kind: data.kind, source: data.source ?? 'manual',
      photo_path: data.photoPath ?? null,
    });
    if (error) throw new Error(error.code === '23505'
      ? 'Check-in de hoje já feito nesse desafio. Um por dia, sem excesso.'
      : 'Check-in fora do período ou você não está no desafio.');
    return { ok: true };
  });

export const deleteChallengeCheckin = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ checkinId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context);
    const { data: rows } = await s.from('challenge_checkins')
      .delete().eq('id', data.checkinId).eq('user_id', context.userId)
      .select('id, photo_path');
    if (!rows?.length) throw new Error('Check-in não encontrado.');
    if (rows[0].photo_path) {
      await s.storage.from('social-media').remove([rows[0].photo_path]);
    }
    return { ok: true };
  });

// Foto de prova: anexar/trocar/remover a do próprio check-in, denunciar a de
// outra pessoa (oculta na hora) e admin restaurar depois de revisar.
export const setCheckinPhoto = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    checkinId: z.string().uuid(), photoPath: z.string().max(120).nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context); await requireActiveProfile(s, context.userId);
    if (data.photoPath
        && !data.photoPath.startsWith(`${context.userId}/checkins/`)) {
      throw new Error('Foto inválida. Tenta de novo.');
    }
    const { data: oldPath, error } = await s.rpc('set_checkin_photo', {
      p_checkin: data.checkinId, p_path: data.photoPath,
    });
    if (error) throw new Error(error.message?.includes('photo_only_workout')
      ? 'Foto de prova é só no check-in de treino.' : 'Check-in não encontrado.');
    if (oldPath && oldPath !== data.photoPath) {
      await s.storage.from('social-media').remove([oldPath]);
    }
    return { ok: true };
  });

export const reportCheckinPhoto = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    checkinId: z.string().uuid(),
    category: z.enum(['conteudo-inadequado', 'spam', 'outro']).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await db(context).rpc('report_checkin_photo', {
      p_checkin: data.checkinId, p_category: data.category ?? 'conteudo-inadequado',
    });
    if (error) throw new Error('Não consegui registrar a denúncia.');
    return { ok: true };
  });

export const restoreCheckinPhoto = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ checkinId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await db(context).rpc('restore_checkin_photo', {
      p_checkin: data.checkinId,
    });
    if (error) throw new Error('Só admin do grupo restaura foto denunciada.');
    return { ok: true };
  });

export const invalidateChallengeCheckin = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    checkinId: z.string().uuid(), reason: z.string().min(1).max(120),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await db(context).rpc('invalidate_challenge_checkin', {
      p_checkin: data.checkinId, p_reason: cleanSocialText(data.reason, 120),
    });
    if (error) throw new Error('Só admin do grupo invalida check-in.');
    return { ok: true };
  });

/** Comentar no check-in de outra pessoa (ou no meu): grupo do desafio ou amigo do dono. */
export const commentCheckin = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    checkinId: z.string().uuid(), text: z.string().min(1).max(CHECKIN_COMMENT_MAX),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context); await requireActiveProfile(s, context.userId);
    const text = cleanCheckinComment(data.text);
    if (!text) throw new Error('Escreve alguma coisa antes de comentar.');
    const warnings = sensitiveWarnings(text);
    if (warnings.length) throw new Error(`Tire do comentário: ${warnings.join(', ')}.`);
    const { error } = await s.from('challenge_checkin_comments').insert({
      checkin_id: data.checkinId, author_id: context.userId, text,
    });
    if (error) throw new Error(error.message?.includes('rate_limit')
      ? 'Muitos comentários seguidos. Tente de novo daqui a pouco.'
      : 'Só quem é do grupo ou amigo de quem fez o check-in comenta aqui.');
    return { ok: true };
  });

/** Moderação: autor, dono do check-in ou admin do grupo apaga o comentário. */
export const deleteCheckinComment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ commentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows } = await db(context).from('challenge_checkin_comments')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', data.commentId).is('deleted_at', null).select('id');
    if (!rows?.length) throw new Error('Comentário não encontrado ou sem permissão pra apagar.');
    return { ok: true };
  });

/** Reagir ao check-in (Frango!/Respeito/O sofá chorou); tocar de novo remove. */
export const reactCheckin = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    checkinId: z.string().uuid(),
    kind: z.enum(CHECKIN_REACTION_KINDS as unknown as [string, ...string[]]),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const s = db(context);
    await requireActiveProfile(s, me);
    const { data: mine } = await s.from('challenge_checkin_reactions')
      .select('kind').match({ checkin_id: data.checkinId, user_id: me }).maybeSingle();
    if (mine?.kind === data.kind) {
      await s.from('challenge_checkin_reactions').delete()
        .match({ checkin_id: data.checkinId, user_id: me });
      return { ok: true, mine: null };
    }
    const { error } = await s.from('challenge_checkin_reactions').upsert({
      checkin_id: data.checkinId, user_id: me, kind: data.kind,
    });
    if (error) throw new Error('Só quem é do grupo ou amigo de quem fez o check-in reage aqui.');
    return { ok: true, mine: data.kind };
  });

/** Denunciar comentário de check-in: entra na fila, some pra quem denunciou via bloqueio/denúncia. */
export const reportCheckinComment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    commentId: z.string().uuid(), authorId: z.string().uuid(),
    category: z.enum(['assedio', 'spam', 'conteudo-inadequado', 'outro']),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await db(context).from('social_reports').insert({
      reporter_id: context.userId, target_kind: 'comentario-checkin',
      target_id: data.commentId, target_user_id: data.authorId,
      category: data.category,
    });
    if (error) throw new Error(error.message?.includes('rate_limit')
      ? 'Muitas denúncias seguidas. Tente de novo daqui a pouco.'
      : 'Não consegui registrar a denúncia.');
    return { ok: true };
  });
