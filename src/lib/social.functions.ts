import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import {
  BIO_MAX, POST_TEXT_MAX, FRIEND_REQUEST_EXPIRY_MS,
  cleanSocialText, normalizeUsername, nudgeDayKey, sensitiveWarnings, validUsername,
} from '@/components/frangometro/social-rules';
import { REACTION_KINDS, REPORT_CATEGORIES, reactionSummary } from './social-store';
import { isDuplicatePost, spamWarnings } from './social-retention';
import { validCheckinPhotoPath } from '@/components/frangometro/frangada-rules';
import {
  canSeeProfileExtra, canViewSocialProfile, profileAchievements, profileRelation,
  seasonAchievements, statusOfDay, validSocialAvatarPath,
  type ProfileVisibility, type StatusKind,
} from './social-profile-rules';

// Social fase 1 (amigos mútuos, feed privado opt-in) — Supabase direto, sem
// Lovable. Tabelas + RLS na migration supabase/migrations/20261223000100:
// context.supabase roda como a pessoa logada e o RLS é a fronteira real
// (amigo vê, estranho/bloqueado não, aceite só de quem não pediu, rate limit
// por trigger). Service role só no resgate de convite (hash ilegível por RLS).
// Nenhum dado de saúde entra: post é cópia minimizada e explícita, nunca
// leitura de frango_docs. Tipos gerados: regenerar após aplicar a migration
// (`supabase gen types typescript`) e remover o cast Db.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
const db = (ctx: { supabase: unknown }): Db => ctx.supabase as Db;

const PROFILE_COLS = 'user_id, username, display_name, bio, avatar_path, discoverable, share_workouts, paused, nudges_enabled, created_at, updated_at';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pub = (p: any, avatarUrl: string | null = null) => p && ({
  userId: p.user_id, username: p.username, displayName: p.display_name,
  bio: p.bio, discoverable: p.discoverable, paused: p.paused, avatarUrl, nudgesEnabled: p.nudges_enabled !== false,
});
// Foto do perfil social vive no bucket privado: URL assinada de 10 min, só
// para quem a trava de privacidade já deixou ver a pessoa (amigo, pedido,
// grupo dividido, buscável ou a própria pessoa). Nunca link público.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function signAvatars(rows: any[]): Promise<Map<string, string>> {
  const withPhoto = rows.filter(r => r?.avatar_path && validSocialAvatarPath(r.avatar_path, r.user_id));
  if (!withPhoto.length) return new Map();
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: signed } = await (supabaseAdmin as Db).storage.from('social-media')
    .createSignedUrls(withPhoto.map(r => r.avatar_path), 600);
  const byPath = new Map((signed ?? []).map((x: Db) => [x.path, x.signedUrl]));
  return new Map(withPhoto.map(r => [r.user_id, byPath.get(r.avatar_path)]).filter(([, u]) => u) as [string, string][]);
}
const pair = (a: string, b: string) => (a < b ? { user_a: a, user_b: b } : { user_a: b, user_b: a });
const rateMsg = (e: Db, fallback: string) =>
  e?.message?.includes('rate_limit') ? 'Muitas ações seguidas. Tente de novo daqui a pouco.' : fallback;

async function myProfile(s: Db, uid: string) {
  const { data } = await s.from('social_profiles').select(PROFILE_COLS).eq('user_id', uid).maybeSingle();
  return data ?? null;
}
async function requireProfile(s: Db, uid: string) {
  const p = await myProfile(s, uid);
  if (!p) throw new Error('Ative seu perfil social primeiro.');
  return p;
}

/** Aviso push best effort: sem aparelho ativado ou com push fora do ar, o
 *  pedido continua aparecendo no app (selo da Granja + faixa de aviso). */
async function notifyFriendPush(
  targetUserId: string,
  actorProfile: Db,
  kind: 'pedido-amizade' | 'amizade-aceita' | 'cutucada-rael',
) {
  try {
    const [{ supabaseAdmin }, { sendPush }, { notifySocialPush }] = await Promise.all([
      import('@/integrations/supabase/client.server'),
      import('./web-push.server'),
      import('./social-push.server'),
    ]);
    await notifySocialPush(supabaseAdmin as Db, sendPush, {
      targetUserId,
      kind,
      actor: {
        userId: actorProfile.user_id,
        username: actorProfile.username,
        displayName: actorProfile.display_name,
      },
    });
  } catch { /* push é aviso, nunca trava a amizade */ }
}

/** Contagem leve para o selo da aba Granja e a faixa dentro do app. */
export const getIncomingFriendRequestNotice = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const me = context.userId;
    const { data } = await db(context).from('friendships')
      .select('requested_by, created_at, expires_at')
      .eq('status', 'pendente')
      .neq('requested_by', me)
      .or(`user_a.eq.${me},user_b.eq.${me}`)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });
    return { count: data?.length ?? 0, latestAt: data?.[0]?.created_at ?? null };
  });

export const getSocialState = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
  const clientToday = data.today ?? new Date().toISOString().slice(0, 10);
  const me = context.userId; const s = db(context);
  const profile = await myProfile(s, me);
  if (!profile) return { profile: null, friends: [], incoming: [], outgoing: [], blocked: [], feed: [], nudgesSentToday: [], nudgesReceived: [] };
  const now = Date.now();
  const [{ data: friendships }, { data: blocks }, { data: posts }, { data: myReports }, { data: nudges }, { data: myExtras }, { data: myLink }] = await Promise.all([
    s.from('friendships').select('user_a, user_b, requested_by, status, expires_at')
      .or(`user_a.eq.${me},user_b.eq.${me}`),
    s.from('blocks').select('blocked_id').eq('blocker_id', me),
    // RLS já filtra o feed: só meu post ou de amigo mútuo sem bloqueio/pausa.
    s.from('social_posts').select('id, author_id, kind, text, photo_path, created_at')
      .order('created_at', { ascending: false }).limit(50),
    s.from('social_reports').select('target_id').eq('reporter_id', me).eq('target_kind', 'post'),
    // Cutucadas de hoje (Bahia): quem eu já cutuquei e quem me cutucou.
    s.from('social_nudges').select('sender_id, target_id')
      .eq('nudge_date', nudgeDayKey())
      .or(`sender_id.eq.${me},target_id.eq.${me}`),
    // Status/link do meu perfil não dependem do resto: mesma rodada.
    s.from('social_profile_extras')
      .select('status_kind, status_date, status_visibility, achievements_visibility')
      .eq('user_id', me).maybeSingle(),
    s.from('social_profile_links').select('created_at').eq('owner_id', me).maybeSingle(),
  ]);
  const alive = (friendships ?? []).filter((f: Db) =>
    f.status === 'amigos' || Date.parse(f.expires_at) > now);
  const otherIds = [...new Set([
    ...alive.map((f: Db) => (f.user_a === me ? f.user_b : f.user_a)),
    ...(blocks ?? []).map((b: Db) => b.blocked_id),
    ...(posts ?? []).map((p: Db) => p.author_id),
    ...(nudges ?? []).map((n: Db) => n.sender_id),
  ])].filter(id => id !== me);
  const { data: people } = otherIds.length
    ? await s.from('social_profiles').select(PROFILE_COLS).in('user_id', otherIds)
    : { data: [] };
  const peopleIds = new Set((people ?? []).map((p: Db) => p.user_id));
  const relationIds = [...new Set([
    ...alive.map((f: Db) => (f.user_a === me ? f.user_b : f.user_a)),
    ...(blocks ?? []).map((b: Db) => b.blocked_id),
  ])].filter(id => id !== me && !peopleIds.has(id));
  // Assinar fotos e buscar relação fora do RLS são independentes: uma rodada.
  const [avatarUrls, relationRows] = await Promise.all([
    signAvatars([profile, ...(people ?? [])]),
    relationIds.length
      ? import('@/integrations/supabase/client.server').then(async ({ supabaseAdmin }) => {
          const { data } = await (supabaseAdmin as Db).from('social_profiles')
            .select('user_id, username, display_name, paused').in('user_id', relationIds);
          return data ?? [];
        })
      : Promise.resolve([]),
  ]);
  const byId = new Map((people ?? []).map((p: Db) => [p.user_id, pub(p, avatarUrls.get(p.user_id) ?? null)]));
  const friends = []; const incoming = []; const outgoing = [];
  for (const f of alive) {
    const person = byId.get(f.user_a === me ? f.user_b : f.user_a);
    if (!person) continue;
    if (f.status === 'amigos') friends.push(person);
    else if (f.requested_by === me) outgoing.push(person);
    else incoming.push(person);
  }
  // Gestão (amigos/pedidos/bloqueados) nunca some: quem pausou ou bloqueou
  // sai do RLS, então @/nome/pausa vêm via service role só para quem já tem
  // relação comigo. Sem perfil, linha com fallback para desfazer/recusar.
  if (relationIds.length) {
    for (const r of relationRows) byId.set(r.user_id, {
      userId: r.user_id, username: r.username, displayName: r.display_name,
      bio: '', discoverable: false, paused: r.paused, nudgesEnabled: false,
    });
    for (const id of relationIds) if (!byId.has(id)) byId.set(id, {
      userId: id, username: '', displayName: 'Perfil apagado',
      bio: '', discoverable: false, paused: true, nudgesEnabled: false,
    });
  }
  const blocked = (blocks ?? []).map((b: Db) => byId.get(b.blocked_id)).filter(Boolean)
    .map((person: Db) => ({ ...person, avatarUrl: null, bio: '' }));
  friends.length = 0; incoming.length = 0; outgoing.length = 0;
  for (const f of alive) {
    const person = byId.get(f.user_a === me ? f.user_b : f.user_a);
    if (!person) continue;
    if (f.status === 'amigos') friends.push(person);
    else if (f.requested_by === me) outgoing.push(person);
    else incoming.push(person);
  }
  const reportedByMe = new Set((myReports ?? []).map((r: Db) => r.target_id));
  const visible = profile.paused ? [] : (posts ?? []).filter((p: Db) => !reportedByMe.has(p.id));
  const photoPaths = visible.map((p: Db) => p.photo_path).filter(Boolean);
  const friendIds = friends.map((f: Db) => f.userId);
  // Reações, fotos do feed e status dos amigos: três buscas, uma rodada.
  const [{ data: reactions }, { data: signed }, extrasRows] = await Promise.all([
    visible.length
      ? s.from('social_reactions').select('post_id, user_id, kind')
          .in('post_id', visible.map((p: Db) => p.id))
      : Promise.resolve({ data: [] }),
    photoPaths.length
      ? s.storage.from('social-media').createSignedUrls(photoPaths, 600)
      : Promise.resolve({ data: [] }),
    friendIds.length
      ? import('@/integrations/supabase/client.server').then(async ({ supabaseAdmin }) => {
          const { data } = await (supabaseAdmin as Db).from('social_profile_extras')
            .select('user_id, status_kind, status_date, status_visibility').in('user_id', friendIds);
          return data ?? [];
        })
      : Promise.resolve([]),
  ]);
  const photoUrlOf = new Map((signed ?? []).map((x: Db) => [x.path, x.signedUrl]));
  const feed = visible.map((p: Db) => ({
    id: p.id, authorId: p.author_id, kind: p.kind, text: p.text, createdAt: p.created_at,
    photoUrl: p.photo_path ? (photoUrlOf.get(p.photo_path) ?? null) : null,
    author: p.author_id === me ? pub(profile, avatarUrls.get(me) ?? null) : byId.get(p.author_id) ?? null,
    reactions: reactionSummary(
      (reactions ?? []).map((r: Db) => ({ postId: r.post_id, userId: r.user_id, kind: r.kind, createdAt: '' })),
      p.id, me),
  })).filter((p: Db) => p.author);
  // Status do dia: o meu (pra editar) e o dos amigos aceitos que deixaram
  // amigos verem. Tabela própria com RLS do dono; leitura dos outros só
  // via service role e só de quem já é meu amigo aceito.
  if (friendIds.length) {
    const statusById = new Map(extrasRows
      .filter((r: Db) => canSeeProfileExtra(r.status_visibility, 'amigo'))
      .map((r: Db) => [r.user_id, statusOfDay(r.status_kind, r.status_date, clientToday)]));
    for (const f of friends as Db[]) f.status = statusById.get(f.userId) ?? null;
  }
  return {
    profile: {
      ...pub(profile, avatarUrls.get(me) ?? null), shareWorkouts: profile.share_workouts,
      status: statusOfDay(myExtras?.status_kind, myExtras?.status_date, clientToday),
      statusVisibility: (myExtras?.status_visibility ?? 'amigos') as ProfileVisibility,
      achievementsVisibility: (myExtras?.achievements_visibility ?? 'granja') as ProfileVisibility,
      hasProfileLink: !!myLink,
    },
    friends, incoming, outgoing, blocked, feed,
    nudgesSentToday: (nudges ?? []).filter((n: Db) => n.sender_id === me).map((n: Db) => n.target_id),
    nudgesReceived: (nudges ?? []).filter((n: Db) => n.target_id === me)
      .map((n: Db) => byId.get(n.sender_id)).filter(Boolean),
  };
});

export const activateSocial = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    username: z.string().min(3).max(24), displayName: z.string().min(1).max(40),
    bio: z.string().max(BIO_MAX).optional(), discoverable: z.boolean(), adult: z.literal(true),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const s = db(context);
    if (await myProfile(s, me)) throw new Error('Seu perfil social já está ativo.');
    const username = normalizeUsername(data.username);
    if (!validUsername(username)) throw new Error('Username inválido: 3 a 20 letras minúsculas, números, ponto ou sublinhado.');
    const warnings = sensitiveWarnings(`${data.displayName} ${data.bio ?? ''}`);
    if (warnings.length) throw new Error(`Tire do perfil: ${warnings.join(', ')}.`);
    const { data: row, error } = await s.from('social_profiles').insert({
      user_id: me, username, display_name: cleanSocialText(data.displayName, 40),
      bio: cleanSocialText(data.bio ?? '', BIO_MAX), discoverable: data.discoverable,
    }).select(PROFILE_COLS).single();
    if (error) throw new Error(error.code === '23505' ? 'Esse @ já está em uso. Escolha outro.' : 'Não consegui ativar agora. Tente de novo.');
    return { profile: pub(row) };
  });

export const updateSocialProfile = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    displayName: z.string().min(1).max(40), bio: z.string().max(BIO_MAX),
    discoverable: z.boolean(), shareWorkouts: z.boolean(), paused: z.boolean(),
    nudgesEnabled: z.boolean().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context); await requireProfile(s, context.userId);
    const warnings = sensitiveWarnings(`${data.displayName} ${data.bio}`);
    if (warnings.length) throw new Error(`Tire do perfil: ${warnings.join(', ')}.`);
    const { error } = await s.from('social_profiles').update({
      display_name: cleanSocialText(data.displayName, 40),
      bio: cleanSocialText(data.bio, BIO_MAX), discoverable: data.discoverable,
      share_workouts: data.shareWorkouts, paused: data.paused,
      ...(data.nudgesEnabled === undefined ? {} : { nudges_enabled: data.nudgesEnabled }),
      updated_at: new Date().toISOString(),
    }).eq('user_id', context.userId);
    if (error) throw new Error('Não consegui salvar agora.');
    return { ok: true };
  });

export const searchSocialUser = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ username: z.string().min(3).max(24) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = db(context); const prof = await requireProfile(s, context.userId);
    if (prof.paused) throw new Error('Seu social está pausado. Despause para buscar.');
    const username = normalizeUsername(data.username);
    if (!validUsername(username)) return { person: null };
    // RLS: só devolve quem ligou a descoberta (ou amigo), nunca bloqueado/pausado.
    const { data: row } = await s.from('social_profiles').select(PROFILE_COLS)
      .eq('username', username).neq('user_id', context.userId).maybeSingle();
    const urls = row ? await signAvatars([row]) : new Map();
    return { person: row ? pub(row, urls.get(row.user_id) ?? null) : null };
  });

export const socialFriendAction = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    targetUserId: z.string().uuid(),
    action: z.enum(['pedir', 'aceitar', 'recusar', 'desfazer', 'bloquear', 'desbloquear']),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const target = data.targetUserId; const s = db(context);
    if (target === me) throw new Error('Você já é seu melhor amigo de treino.');
    const myProf = await requireProfile(s, me);
    const p = pair(me, target);
    if (data.action === 'bloquear') {
      const { error } = await s.from('blocks').insert({ blocker_id: me, blocked_id: target });
      if (error && error.code !== '23505') throw new Error('Não consegui bloquear.');
      await s.from('friendships').delete().match(p);
      return { ok: true };
    }
    if (data.action === 'desbloquear') {
      await s.from('blocks').delete().match({ blocker_id: me, blocked_id: target });
      return { ok: true };
    }
    if (data.action === 'pedir') {
      // Pedido vencido sai da frente; RLS barra bloqueio/pausa/sem perfil.
      await s.from('friendships').delete().match(p)
        .eq('status', 'pendente').lt('expires_at', new Date().toISOString());
      const { error } = await s.from('friendships').insert({
        ...p, requested_by: me,
        expires_at: new Date(Date.now() + FRIEND_REQUEST_EXPIRY_MS).toISOString(),
      });
      if (error) throw new Error(rateMsg(error,
        error.code === '23505' ? 'Já existe um pedido ou amizade entre vocês.'
          : 'Não é possível pedir agora (perfil pausado ou bloqueio).'));
      await notifyFriendPush(target, myProf, 'pedido-amizade');
      return { ok: true };
    }
    if (data.action === 'aceitar') {
      // RLS: update só de quem NÃO pediu e só para 'amigos'.
      const { data: rows, error } = await s.from('friendships')
        .update({ status: 'amigos' }).match(p).eq('status', 'pendente')
        .eq('requested_by', target).select('status, requested_by');
      if (error || !rows?.length || rows[0].requested_by !== target) {
        throw new Error('Não há pedido dessa pessoa para aceitar.');
      }
      await notifyFriendPush(target, myProf, 'amizade-aceita');
      return { ok: true };
    }
    // recusar / desfazer: apaga a relação, sem aviso à outra pessoa.
    await s.from('friendships').delete().match(p);
    return { ok: true };
  });

/** Cutucada do Rael: 1 por amigo por dia (chave primária do banco), só
 *  amigo mútuo com social ativo e cutucadas ligadas do lado de quem recebe.
 *  Push é best effort; o aviso dentro do app vem do getSocialState. */
export const sendSocialNudge = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ targetUserId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const s = db(context);
    if (data.targetUserId === me) throw new Error('Cutucar a si mesmo o Rael já faz por você.');
    const myProf = await requireProfile(s, me);
    if (myProf.paused) throw new Error('Seu social está pausado. Despause para cutucar.');
    const { error } = await s.from('social_nudges').insert({
      sender_id: me, target_id: data.targetUserId, nudge_date: nudgeDayKey(),
    });
    if (error) throw new Error(error.code === '23505'
      ? 'Você já cutucou essa pessoa hoje. Amanhã o Rael libera de novo.'
      : 'Não deu pra cutucar: precisa ser amigo, com o social ativo e as cutucadas ligadas.');
    await notifyFriendPush(data.targetUserId, myProf, 'cutucada-rael');
    return { ok: true };
  });

export const createSocialPost = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    kind: z.enum(['treino', 'texto']), text: z.string().min(1).max(POST_TEXT_MAX),
    confirmSensitive: z.boolean().optional(),
    photoPath: z.string().max(200).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const s = db(context);
    const profile = await requireProfile(s, me);
    if (profile.paused) throw new Error('Seu social está pausado. Despause para postar.');
    const text = cleanSocialText(data.text, POST_TEXT_MAX);
    if (!text) throw new Error('Escreva algo antes de postar.');
    const warnings = sensitiveWarnings(text);
    if (warnings.length && !data.confirmSensitive) throw new Error(`Isso parece conter ${warnings.join(', ')}. Confirme se quer postar mesmo assim.`);
    const spam = spamWarnings(text);
    if (spam.length) throw new Error(`Isso parece spam (${spam.join(', ')}). Escreva como gente que o Rael libera.`);
    // Anti-spam: mesmo texto nas últimas 24h não entra de novo (rate limit do
    // banco continua sendo a trava de volume).
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: recent } = await s.from('social_posts').select('text')
      .eq('author_id', me).gte('created_at', since).order('created_at', { ascending: false }).limit(10);
    if (isDuplicatePost(text, (recent ?? []).map((r: Db) => r.text))) {
      throw new Error('Você já postou isso nas últimas 24h. Conta a novidade de hoje.');
    }
    if (data.photoPath && !validCheckinPhotoPath(data.photoPath, me)) {
      throw new Error('Foto inválida. Escolha a foto de novo.');
    }
    const { data: row, error } = await s.from('social_posts')
      .insert({ author_id: me, kind: data.kind, text, photo_path: data.photoPath ?? null })
      .select('id, author_id, kind, text, created_at').single();
    if (error) throw new Error(rateMsg(error, 'Não consegui postar agora.'));
    return { post: { id: row.id, authorId: row.author_id, kind: row.kind, text: row.text, createdAt: row.created_at } };
  });

export const deleteSocialPost = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ postId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows } = await db(context).from('social_posts')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', data.postId).eq('author_id', context.userId).select('id');
    if (!rows?.length) throw new Error('Post não encontrado.');
    return { ok: true };
  });

export const reactSocial = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ postId: z.string().uuid(), kind: z.enum(REACTION_KINDS) }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const s = db(context);
    const prof = await requireProfile(s, me);
    if (prof.paused) throw new Error('Seu social está pausado. Despause para reagir.');
    const { data: current } = await s.from('social_reactions').select('kind')
      .match({ post_id: data.postId, user_id: me }).maybeSingle();
    // RLS: insert só em post visível (meu ou de amigo sem bloqueio).
    const { error } = current?.kind === data.kind
      ? await s.from('social_reactions').delete().match({ post_id: data.postId, user_id: me })
      : await s.from('social_reactions').upsert({ post_id: data.postId, user_id: me, kind: data.kind });
    if (error) throw new Error('Só amigos podem reagir.');
    return { ok: true };
  });

export const reportSocial = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    targetKind: z.enum(['post', 'perfil']), targetId: z.string().min(1).max(80),
    category: z.enum(REPORT_CATEGORIES),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const s = db(context);
    await requireProfile(s, me);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.targetId);
    const { error } = await s.from('social_reports').insert({
      reporter_id: me, target_kind: data.targetKind,
      target_id: data.targetKind === 'post' && isUuid ? data.targetId : null,
      target_user_id: data.targetKind === 'perfil' && isUuid ? data.targetId : null,
      category: data.category,
    });
    if (error) throw new Error(rateMsg(error, 'Não consegui registrar a denúncia.'));
    return { ok: true };
  });

export const deleteSocialIdentity = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const me = context.userId; const s = db(context);
  if (!await myProfile(s, me)) return { ok: true };
  // Apagar a identidade apaga o social INTEIRO, competição incluída: nada de
  // grupo/check-in/foto ressuscitar ao criar um @ novo com a mesma conta.
  // Service role porque RLS não deixa apagar linha de outros (ex.: check-ins
  // dentro do grupo que eu criei, que some junto). Bloqueios CONTRA mim ficam:
  // quem me bloqueou não perde a proteção porque apaguei o perfil.
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const admin = supabaseAdmin as Db;
  // Fotos primeiro (posts + check-ins + qualquer arquivo na minha pasta).
  const paths = new Set<string>();
  const { data: myPosts } = await admin.from('social_posts')
    .select('photo_path, media_path').eq('author_id', me);
  for (const row of myPosts ?? []) {
    if (row.photo_path) paths.add(row.photo_path);
    if (row.media_path) paths.add(row.media_path);
  }
  const { data: myCheckins } = await admin.from('challenge_checkins')
    .select('photo_path').eq('user_id', me);
  for (const row of myCheckins ?? []) if (row.photo_path) paths.add(row.photo_path);
  for (const folder of [me, `${me}/checkins`]) {
    const { data: files } = await admin.storage.from('social-media').list(folder, { limit: 1000 });
    for (const f of files ?? []) if (f.name && f.id) paths.add(`${folder}/${f.name}`);
  }
  if (paths.size) await admin.storage.from('social-media').remove([...paths]);
  const wipe = async (table: string, build: (q: Db) => Db) => {
    const { error } = await build(admin.from(table).delete());
    if (error) throw new Error('Não consegui apagar a identidade social.');
  };
  await wipe('challenge_checkin_comments', q => q.eq('author_id', me));
  await wipe('challenge_checkin_reactions', q => q.eq('user_id', me));
  await wipe('challenge_checkins', q => q.eq('user_id', me));
  await wipe('challenge_participants', q => q.eq('user_id', me));
  await wipe('challenges', q => q.eq('creator_id', me));
  await wipe('social_group_invites', q => q.eq('owner_id', me));
  await wipe('social_group_members', q => q.eq('user_id', me));
  await wipe('social_groups', q => q.eq('owner_id', me));
  await wipe('social_comments', q => q.eq('author_id', me));
  await wipe('social_reactions', q => q.eq('user_id', me));
  await wipe('social_posts', q => q.eq('author_id', me));
  await wipe('social_nudges', q => q.or(`sender_id.eq.${me},target_id.eq.${me}`));
  await wipe('friendships', q => q.or(`user_a.eq.${me},user_b.eq.${me}`));
  await wipe('blocks', q => q.eq('blocker_id', me));
  await wipe('invite_codes', q => q.eq('owner_id', me));
  await wipe('social_reports', q => q.eq('reporter_id', me));
  await wipe('social_profiles', q => q.eq('user_id', me));
  return { ok: true };
});


/**
 * Folha de perfil ao tocar num amigo/membro: foto, nome, @, bio, relação,
 * conquistas e últimos check-ins. A trava é social-profile-rules (amigo,
 * pedido pendente, grupo dividido, buscável ou a própria pessoa; bloqueio
 * e pausa fecham). Service role só depois da trava, porque membro do grupo
 * sem amizade não passa no RLS de social_profiles — mas nunca sem a trava.
 * Conquistas vêm só de check-ins de grupos divididos (a própria pessoa vê
 * os dela todos). Peso, dieta, carga e localização nunca entram.
 */
export const getSocialProfile = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    userId: z.string().uuid(),
    today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const target = data.userId; const s = db(context);
    const myProf = await requireProfile(s, me);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const admin = supabaseAdmin as Db;
    const [{ data: targetProf }, { data: blockRows }, { data: friendship }, { data: myGroups }, { data: theirGroups }] =
      await Promise.all([
        admin.from('social_profiles').select(PROFILE_COLS).eq('user_id', target).maybeSingle(),
        admin.from('blocks').select('blocker_id, blocked_id')
          .or(`and(blocker_id.eq.${me},blocked_id.eq.${target}),and(blocker_id.eq.${target},blocked_id.eq.${me})`),
        admin.from('friendships').select('status, requested_by, expires_at').match(pair(me, target)).maybeSingle(),
        admin.from('social_group_members').select('group_id').eq('user_id', me),
        admin.from('social_group_members').select('group_id').eq('user_id', target),
      ]);
    if (!targetProf) return { profile: null };
    const aliveFriendship = friendship
      && (friendship.status === 'amigos' || Date.parse(friendship.expires_at) > Date.now())
      ? friendship : null;
    const theirGroupIds = new Set((theirGroups ?? []).map((g: Db) => g.group_id));
    const sharedGroupIds = (myGroups ?? []).map((g: Db) => g.group_id)
      .filter((id: string) => theirGroupIds.has(id));
    const gate = {
      meId: me, targetId: target,
      targetPaused: !!targetProf.paused, mePaused: !!myProf.paused,
      blockedEither: (blockRows ?? []).length > 0,
      friendship: aliveFriendship?.status ?? null,
      requestedByMe: aliveFriendship?.requested_by === me,
      sharedGroups: sharedGroupIds.length,
      discoverable: !!targetProf.discoverable,
    };
    if (!canViewSocialProfile(gate)) return { profile: null };
    const relation = profileRelation(gate);
    const avatarUrls = await signAvatars([targetProf]);
    // Conquistas: check-ins de desafios dos grupos divididos (ou todos, se eu).
    let checkins: Db[] = [];
    if (target === me) {
      const { data: rows } = await admin.from('challenge_checkins')
        .select('local_date, kind, invalidated_at, challenge_id').eq('user_id', target).limit(1000);
      checkins = rows ?? [];
    } else if (sharedGroupIds.length) {
      const { data: challenges } = await admin.from('challenges')
        .select('id').in('group_id', sharedGroupIds);
      const challengeIds = (challenges ?? []).map((c: Db) => c.id);
      if (challengeIds.length) {
        const { data: rows } = await admin.from('challenge_checkins')
          .select('local_date, kind, invalidated_at, challenge_id').eq('user_id', target)
          .in('challenge_id', challengeIds).limit(1000);
        checkins = rows ?? [];
      }
    }
    const achievements = profileAchievements(
      checkins.map((k: Db) => ({ localDate: k.local_date, kind: k.kind, invalidated: !!k.invalidated_at })),
      data.today);
    const { data: sharedGroupRows } = sharedGroupIds.length
      ? await admin.from('social_groups').select('id, name').in('id', sharedGroupIds)
      : { data: [] };
    // Últimos check-ins do feed: só amigo aceito ou a própria pessoa.
    let recentPosts: Db[] = [];
    if (relation === 'eu' || relation === 'amigo') {
      const { data: posts } = await admin.from('social_posts')
        .select('id, kind, text, photo_path, created_at')
        .eq('author_id', target).is('deleted_at', null)
        .order('created_at', { ascending: false }).limit(5);
      const photoPaths = (posts ?? []).map((post: Db) => post.photo_path).filter(Boolean);
      const { data: signed } = photoPaths.length
        ? await admin.storage.from('social-media').createSignedUrls(photoPaths, 600)
        : { data: [] };
      const photoUrlOf = new Map((signed ?? []).map((x: Db) => [x.path, x.signedUrl]));
      recentPosts = (posts ?? []).map((post: Db) => ({
        id: post.id, kind: post.kind, text: post.text, createdAt: post.created_at,
        photoUrl: post.photo_path ? (photoUrlOf.get(post.photo_path) ?? null) : null,
      }));
    }
    let friendsCount: number | null = null;
    if (relation === 'eu' || relation === 'amigo') {
      const { count } = await admin.from('friendships')
        .select('user_a', { count: 'exact', head: true })
        .eq('status', 'amigos').or(`user_a.eq.${target},user_b.eq.${target}`);
      friendsCount = count ?? null;
    }
    // Pacote perfil: status do dia e conquistas respeitam a visibilidade
    // escolhida pela pessoa; temporadas idem. Amigos em comum só nome/@ de
    // quem já é meu amigo também. Convite pra grupo: meus grupos onde sou
    // admin e a pessoa ainda não está (código gerado na hora, com aceite).
    const { data: extras } = await admin.from('social_profile_extras')
      .select('status_kind, status_date, status_visibility, achievements_visibility')
      .eq('user_id', target).maybeSingle();
    const statusVisibility = (extras?.status_visibility ?? 'amigos') as ProfileVisibility;
    const achievementsVisibility = (extras?.achievements_visibility ?? 'granja') as ProfileVisibility;
    const status = canSeeProfileExtra(statusVisibility, relation)
      ? statusOfDay(extras?.status_kind, extras?.status_date, data.today) : null;
    const seeAchievements = canSeeProfileExtra(achievementsVisibility, relation);
    let seasons = null;
    if (seeAchievements) {
      const { data: parts } = await admin.from('challenge_participants')
        .select('challenge_id').eq('user_id', target).limit(200);
      const partIds = (parts ?? []).map((x: Db) => x.challenge_id);
      if (partIds.length) {
        const { data: chs } = await admin.from('challenges')
          .select('id, group_id, ends_on').in('id', partIds);
        const visibleChs = target === me ? (chs ?? [])
          : (chs ?? []).filter((c: Db) => sharedGroupIds.includes(c.group_id));
        const counts = new Map<string, number>();
        for (const k of checkins) counts.set(k.challenge_id, (counts.get(k.challenge_id) ?? 0) + 1);
        seasons = seasonAchievements(
          visibleChs.map((c: Db) => ({ endsOn: c.ends_on, checkins: counts.get(c.id) ?? 0 })),
          data.today);
      } else seasons = seasonAchievements([], data.today);
    }
    let mutualFriends: { userId: string; username: string; displayName: string }[] = [];
    if (relation === 'amigo') {
      const [{ data: mine }, { data: theirs }] = await Promise.all([
        admin.from('friendships').select('user_a, user_b').eq('status', 'amigos')
          .or(`user_a.eq.${me},user_b.eq.${me}`),
        admin.from('friendships').select('user_a, user_b').eq('status', 'amigos')
          .or(`user_a.eq.${target},user_b.eq.${target}`),
      ]);
      const myIds = new Set((mine ?? []).map((f: Db) => (f.user_a === me ? f.user_b : f.user_a)));
      const mutualIds = (theirs ?? [])
        .map((f: Db) => (f.user_a === target ? f.user_b : f.user_a))
        .filter((id: string) => myIds.has(id) && id !== me && id !== target);
      if (mutualIds.length) {
        const { data: rows } = await admin.from('social_profiles')
          .select('user_id, username, display_name').in('user_id', mutualIds).eq('paused', false);
        mutualFriends = (rows ?? []).map((r: Db) => ({
          userId: r.user_id, username: r.username, displayName: r.display_name,
        }));
      }
    }
    let inviteGroups: { id: string; name: string }[] = [];
    if (relation === 'amigo' || relation === 'grupo') {
      const { data: myAdmin } = await admin.from('social_group_members')
        .select('group_id, role').eq('user_id', me).eq('role', 'admin');
      const candidateIds = (myAdmin ?? []).map((g: Db) => g.group_id)
        .filter((id: string) => !theirGroupIds.has(id));
      if (candidateIds.length) {
        const { data: rows } = await admin.from('social_groups')
          .select('id, name').in('id', candidateIds);
        inviteGroups = (rows ?? []).map((g: Db) => ({ id: g.id, name: g.name }));
      }
    }
    return {
      profile: {
        ...pub(targetProf, avatarUrls.get(target) ?? null),
        relation, status,
        sharedGroups: (sharedGroupRows ?? []).map((g: Db) => ({ id: g.id, name: g.name })),
        achievements: seeAchievements ? achievements : null,
        seasons, mutualFriends, inviteGroups,
        recentPosts, friendsCount,
        memberSince: targetProf.created_at,
      },
    };
  });

/** Foto do perfil social: sobe no bucket privado, aparece só pra quem a
 *  trava deixa ver o perfil. Tirar a foto apaga o arquivo antigo. */
export const updateSocialAvatar = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    avatarPath: z.string().max(200).nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const s = db(context);
    const prof = await requireProfile(s, me);
    if (data.avatarPath && !validSocialAvatarPath(data.avatarPath, me)) {
      throw new Error('Foto inválida. Escolha a foto de novo.');
    }
    const { error } = await s.from('social_profiles')
      .update({ avatar_path: data.avatarPath, updated_at: new Date().toISOString() })
      .eq('user_id', me);
    if (error) throw new Error('Não consegui salvar a foto agora.');
    if (prof.avatar_path && prof.avatar_path !== data.avatarPath) {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      await (supabaseAdmin as Db).storage.from('social-media').remove([prof.avatar_path]);
    }
    return { ok: true };
  });

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export const createInviteCode = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = db(context); const prof = await requireProfile(s, context.userId);
    if (prof.paused) throw new Error('Seu social está pausado. Despause para convidar.');
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const code = [...crypto.getRandomValues(new Uint8Array(9))]
      .map(b => alphabet[b % alphabet.length]).join('');
    const { error } = await s.from('invite_codes')
      .insert({ code_hash: await sha256Hex(code), owner_id: context.userId });
    if (error) throw new Error('Não consegui gerar o convite.');
    return { code, expiresInDays: 7, maxUses: 5 };
  });

/** Resgate: service role só para achar o hash; amizade nasce 'amigos' porque
 *  quem convidou já consentiu e quem resgata também. Bloqueio/pausa barram. */
export const redeemInviteCode = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: z.string().min(6).max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId;
    const myProf = await requireProfile(db(context), me);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const admin = supabaseAdmin as Db;
    const { data: invite } = await admin.from('invite_codes')
      .select('code_hash, owner_id, expires_at, max_uses, uses, revoked_at')
      .eq('code_hash', await sha256Hex(data.code.trim().toUpperCase())).maybeSingle();
    if (!invite || invite.revoked_at || new Date(invite.expires_at) < new Date()
        || invite.uses >= invite.max_uses) throw new Error('Convite inválido ou vencido.');
    if (invite.owner_id === me) throw new Error('Esse convite é seu.');
    const { data: blocked } = await admin.from('blocks').select('blocker_id')
      .or(`and(blocker_id.eq.${me},blocked_id.eq.${invite.owner_id}),and(blocker_id.eq.${invite.owner_id},blocked_id.eq.${me})`)
      .limit(1);
    if (blocked?.length) throw new Error('Convite inválido ou vencido.');
    const { data: profiles } = await admin.from('social_profiles')
      .select('user_id, paused').in('user_id', [me, invite.owner_id]);
    if ((profiles ?? []).length < 2 || profiles.some((p: Db) => p.paused)) {
      throw new Error('Os dois precisam estar com o social ativo.');
    }
    const p = pair(me, invite.owner_id);
    const { data: existing } = await admin.from('friendships')
      .select('status').match(p).maybeSingle();
    if (existing?.status === 'amigos') return { ok: true };
    // Consumo atômico: concorrência não passa do max_uses.
    const { data: consumed } = await admin.from('invite_codes')
      .update({ uses: invite.uses + 1 }).eq('code_hash', invite.code_hash)
      .eq('uses', invite.uses).lt('uses', invite.max_uses)
      .is('revoked_at', null).gt('expires_at', new Date().toISOString())
      .select('code_hash');
    if (!consumed?.length) throw new Error('Convite inválido ou vencido.');
    const { error } = existing
      ? await admin.from('friendships').update({ status: 'amigos' }).match(p)
      : await admin.from('friendships').insert({
          ...p, requested_by: invite.owner_id, status: 'amigos',
        });
    if (error && error.code !== '23505') throw new Error('Não consegui usar o convite.');
    if (!error) await notifyFriendPush(invite.owner_id, myProf, 'amizade-aceita');
    return { ok: true };
  });

/** Status do dia: manual, expira sozinho (só vale na data marcada). */
export const setSocialStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    kind: z.enum(['treinei', 'descanso', 'mais-tarde']).nullable(),
    today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const s = db(context);
    const prof = await requireProfile(s, me);
    if (prof.paused) throw new Error('Seu social está pausado. Despause para marcar status.');
    const { error } = await s.from('social_profile_extras').upsert({
      user_id: me,
      status_kind: data.kind, status_date: data.kind ? data.today : null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (error) throw new Error('Não consegui salvar o status agora.');
    return { ok: true };
  });

/** Privacidade granular: quem vê meu status e minhas conquistas. */
export const updateProfilePrivacy = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    statusVisibility: z.enum(['amigos', 'granja', 'ninguem']),
    achievementsVisibility: z.enum(['amigos', 'granja', 'ninguem']),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const s = db(context);
    await requireProfile(s, me);
    const { error } = await s.from('social_profile_extras').upsert({
      user_id: me,
      status_visibility: data.statusVisibility,
      achievements_visibility: data.achievementsVisibility,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (error) throw new Error('Não consegui salvar a privacidade agora.');
    return { ok: true };
  });

/** Link/QR do perfil: token revogável, só o hash fica no banco. Gerar de
 *  novo troca o token e invalida o link antigo na hora. */
export const createProfileLink = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const me = context.userId; const s = db(context);
    const prof = await requireProfile(s, me);
    if (prof.paused) throw new Error('Seu social está pausado. Despause para gerar o link.');
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const token = [...crypto.getRandomValues(new Uint8Array(24))]
      .map(b => alphabet[b % alphabet.length]).join('');
    const { error } = await s.from('social_profile_links').upsert({
      owner_id: me, token_hash: await sha256Hex(token), created_at: new Date().toISOString(),
    }, { onConflict: 'owner_id' });
    if (error) throw new Error('Não consegui gerar o link agora.');
    return { token };
  });

export const revokeProfileLink = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = db(context); await requireProfile(s, context.userId);
    await s.from('social_profile_links').delete().eq('owner_id', context.userId);
    return { ok: true };
  });

/** Abrir o link/QR de alguém: vira pedido de amizade (quem gerou consentiu
 *  em ser achado; quem abre consente em pedir). Aceite continua manual.
 *  Bloqueio/pausa/sem perfil: mesma resposta vaga, sem vazar quem é. */
export const redeemProfileLink = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ token: z.string().min(24).max(24) }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId;
    const myProf = await requireProfile(db(context), me);
    if (myProf.paused) throw new Error('Seu social está pausado. Despause para usar o link.');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const admin = supabaseAdmin as Db;
    const { data: link } = await admin.from('social_profile_links')
      .select('owner_id').eq('token_hash', await sha256Hex(data.token.trim().toUpperCase())).maybeSingle();
    if (!link) throw new Error('Link inválido ou revogado.');
    if (link.owner_id === me) throw new Error('Esse link é seu. Manda pra quem você quer na granja.');
    const owner = link.owner_id as string;
    const [{ data: blocked }, { data: ownerProf }, { data: existing }] = await Promise.all([
      admin.from('blocks').select('blocker_id')
        .or(`and(blocker_id.eq.${me},blocked_id.eq.${owner}),and(blocker_id.eq.${owner},blocked_id.eq.${me})`)
        .limit(1),
      admin.from('social_profiles').select('user_id, username, display_name, paused')
        .eq('user_id', owner).maybeSingle(),
      admin.from('friendships').select('status, requested_by, expires_at').match(pair(me, owner)).maybeSingle(),
    ]);
    if (blocked?.length || !ownerProf || ownerProf.paused) throw new Error('Link inválido ou revogado.');
    const person = { userId: owner, username: ownerProf.username, displayName: ownerProf.display_name };
    if (existing?.status === 'amigos') return { person, state: 'amigos' as const };
    if (existing?.status === 'pendente' && Date.parse(existing.expires_at) > Date.now()) {
      return { person, state: existing.requested_by === me ? 'pedido-enviado' as const : 'pedido-recebido' as const };
    }
    if (existing) await admin.from('friendships').delete().match(pair(me, owner));
    const { error } = await admin.from('friendships').insert({
      ...pair(me, owner), requested_by: me,
      expires_at: new Date(Date.now() + FRIEND_REQUEST_EXPIRY_MS).toISOString(),
    });
    if (error) throw new Error(rateMsg(error, 'Não consegui enviar o pedido agora.'));
    await notifyFriendPush(owner, myProf, 'pedido-amizade');
    return { person, state: 'pedido-enviado' as const };
  });
