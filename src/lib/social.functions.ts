import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import {
  BIO_MAX, POST_TEXT_MAX, RATE_LIMITS, FRIEND_REQUEST_EXPIRY_MS,
  cleanSocialText, normalizeUsername, sensitiveWarnings, validUsername, withinRateLimit,
} from '@/components/frangometro/social-rules';
import {
  REACTION_KINDS, REPORT_CATEGORIES, blockedIdsOf, friendIdsOf, friendshipAlive,
  otherOf, pairKey, postVisibleTo, publicProfile, reactionSummary,
  type Friendship, type SocialBlock, type SocialPost, type SocialProfile, type SocialReaction,
} from './social-store';

// Social fase 1 (amigos mútuos, feed privado opt-in). Documentos JSON no bucket
// privado que já existe; só o servidor (service role) lê/escreve e toda ação
// revalida amizade/bloqueio aqui — esconder botão não é controle. Nenhum dado
// de saúde (peso, dieta, localização, horário) entra: post é texto explícito.
const BUCKET = 'frango-media';
const ROOT = 'social';
const recent = new Map<string, number[]>();

function rateLimit(userId: string, action: keyof typeof RATE_LIMITS) {
  const key = `${userId}:${action}`; const now = Date.now();
  const last = (recent.get(key) ?? []).filter(t => now - t < 60 * 60_000);
  if (!withinRateLimit(last, RATE_LIMITS[action], now)) throw new Error('Muitas ações seguidas. Tente de novo daqui a pouco.');
  recent.set(key, [...last, now]);
}

async function store() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin.storage.from(BUCKET);
}
async function readJson<T>(path: string): Promise<T | null> {
  const s = await store();
  const { data, error } = await s.download(path);
  if (error || !data) return null;
  try { return JSON.parse(await data.text()) as T; } catch { return null; }
}
async function writeJson(path: string, value: unknown, upsert = true): Promise<boolean> {
  const s = await store();
  const body = new Blob([JSON.stringify(value)], { type: 'application/json' });
  const { error } = await s.upload(path, body, { contentType: 'application/json', upsert });
  return !error;
}
async function removePaths(paths: string[]) {
  if (!paths.length) return;
  const s = await store();
  await s.remove(paths);
}
async function listFolder(folder: string, limit = 1000): Promise<string[]> {
  const s = await store();
  const { data, error } = await s.list(folder, { limit, sortBy: { column: 'name', order: 'desc' } });
  if (error || !data) return [];
  return data.filter(f => f.name.endsWith('.json')).map(f => `${folder}/${f.name}`);
}
async function readMany<T>(paths: string[]): Promise<T[]> {
  const out: T[] = [];
  for (const p of paths) { const v = await readJson<T>(p); if (v) out.push(v); }
  return out;
}

const profilePath = (uid: string) => `${ROOT}/profiles/${uid}.json`;
const usernamePath = (u: string) => `${ROOT}/usernames/${u}.json`;
const friendshipPath = (x: string, y: string) => `${ROOT}/friendships/${pairKey(x, y)}.json`;
const blockPath = (blocker: string, blocked: string) => `${ROOT}/blocks/${blocker}__${blocked}.json`;

async function myProfile(uid: string) { return readJson<SocialProfile>(profilePath(uid)); }
async function requireProfile(uid: string): Promise<SocialProfile> {
  const p = await myProfile(uid);
  if (!p) throw new Error('Ative seu perfil social primeiro.');
  return p;
}
async function allFriendshipsOf(uid: string): Promise<Friendship[]> {
  const paths = (await listFolder(`${ROOT}/friendships`)).filter(p => p.includes(uid));
  const all = await readMany<Friendship>(paths);
  return all.filter(f => f.a === uid || f.b === uid);
}
async function allBlocksOf(uid: string): Promise<SocialBlock[]> {
  const paths = (await listFolder(`${ROOT}/blocks`)).filter(p => p.includes(uid));
  const all = await readMany<SocialBlock>(paths);
  return all.filter(b => b.blocker === uid || b.blocked === uid);
}
async function profileOf(uid: string) { return readJson<SocialProfile>(profilePath(uid)); }

export const getSocialState = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const me = context.userId; const now = Date.now();
  const profile = await myProfile(me);
  if (!profile) return { profile: null, friends: [], incoming: [], outgoing: [], blocked: [], feed: [] };
  const [friendships, blocks] = await Promise.all([allFriendshipsOf(me), allBlocksOf(me)]);
  const alive = friendships.filter(f => friendshipAlive(f, now));
  const friendIds = friendIdsOf(alive, me, now);
  const blockedIds = blockedIdsOf(blocks, me);
  const people = new Map<string, ReturnType<typeof publicProfile>>();
  const loadPerson = async (uid: string) => {
    if (!people.has(uid)) { const p = await profileOf(uid); if (p) people.set(uid, publicProfile(p)); }
    return people.get(uid) ?? null;
  };
  const friends = []; const incoming = []; const outgoing = [];
  for (const f of alive) {
    const other = otherOf(f, me);
    if (blockedIds.has(other)) continue;
    const person = await loadPerson(other);
    if (!person) continue;
    if (f.status === 'amigos') friends.push(person);
    else if (f.requestedBy === me) outgoing.push(person);
    else incoming.push(person);
  }
  const blocked = [];
  for (const b of blocks) if (b.blocker === me) { const p = await loadPerson(b.blocked); if (p) blocked.push(p); }
  // Feed: posts recentes de mim e de amigos mútuos, cronológico.
  const postPaths = (await listFolder(`${ROOT}/posts`, 200)).slice(0, 100);
  const posts = await readMany<SocialPost>(postPaths);
  const reportPaths = (await listFolder(`${ROOT}/reports`, 200)).filter(p => p.includes(me));
  const myReports = await readMany<{ reporterId: string; targetId: string }>(reportPaths);
  const reportedByMe = new Set(myReports.filter(r => r.reporterId === me).map(r => r.targetId));
  const reactionPaths = await listFolder(`${ROOT}/reactions`);
  const reactions = await readMany<SocialReaction>(reactionPaths.slice(0, 500));
  const feed = [];
  for (const post of posts.sort((x, y) => y.createdAt.localeCompare(x.createdAt))) {
    const author = post.authorId === me ? publicProfile(profile) : await loadPerson(post.authorId);
    if (!author) continue;
    if (!postVisibleTo(post, me, friendIds, blockedIds, author.paused, reportedByMe)) continue;
    feed.push({ ...post, author, reactions: reactionSummary(reactions, post.id, me) });
    if (feed.length >= 50) break;
  }
  return { profile: { ...publicProfile(profile), shareWorkouts: profile.shareWorkouts }, friends, incoming, outgoing, blocked, feed };
});

export const activateSocial = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    username: z.string().min(3).max(24), displayName: z.string().min(1).max(40),
    bio: z.string().max(BIO_MAX).optional(), discoverable: z.boolean(), adult: z.literal(true),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId;
    if (await myProfile(me)) throw new Error('Seu perfil social já está ativo.');
    const username = normalizeUsername(data.username);
    if (!validUsername(username)) throw new Error('Username inválido: 3 a 20 letras minúsculas, números, ponto ou sublinhado.');
    const claimed = await writeJson(usernamePath(username), { userId: me }, false);
    if (!claimed) throw new Error('Esse @ já está em uso. Escolha outro.');
    const now = new Date().toISOString();
    const profile: SocialProfile = {
      userId: me, username, displayName: cleanSocialText(data.displayName, 40),
      bio: cleanSocialText(data.bio ?? '', BIO_MAX), discoverable: data.discoverable,
      shareWorkouts: false, paused: false, createdAt: now, updatedAt: now,
    };
    if (!await writeJson(profilePath(me), profile)) {
      await removePaths([usernamePath(username)]);
      throw new Error('Não consegui ativar agora. Tente de novo.');
    }
    return { profile: publicProfile(profile) };
  });

export const updateSocialProfile = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    displayName: z.string().min(1).max(40), bio: z.string().max(BIO_MAX),
    discoverable: z.boolean(), shareWorkouts: z.boolean(), paused: z.boolean(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const profile = await requireProfile(me);
    const next: SocialProfile = { ...profile, displayName: cleanSocialText(data.displayName, 40), bio: cleanSocialText(data.bio, BIO_MAX), discoverable: data.discoverable, shareWorkouts: data.shareWorkouts, paused: data.paused, updatedAt: new Date().toISOString() };
    if (!await writeJson(profilePath(me), next)) throw new Error('Não consegui salvar agora.');
    return { ok: true };
  });

export const searchSocialUser = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ username: z.string().min(3).max(24) }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; await requireProfile(me);
    const username = normalizeUsername(data.username);
    if (!validUsername(username)) return { person: null };
    const claim = await readJson<{ userId: string }>(usernamePath(username));
    if (!claim || claim.userId === me) return { person: null };
    const [person, blocks] = await Promise.all([profileOf(claim.userId), allBlocksOf(me)]);
    // Busca só acha quem ligou a descoberta; bloqueio esconde dos dois lados.
    if (!person || !person.discoverable || person.paused || blockedIdsOf(blocks, me).has(person.userId)) return { person: null };
    return { person: publicProfile(person) };
  });

export const socialFriendAction = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    targetUserId: z.string().min(1).max(80),
    action: z.enum(['pedir', 'aceitar', 'recusar', 'desfazer', 'bloquear', 'desbloquear']),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const target = data.targetUserId;
    if (target === me) throw new Error('Você já é seu melhor amigo de treino.');
    await requireProfile(me);
    const targetProfile = await profileOf(target);
    if (!targetProfile && data.action !== 'desbloquear') throw new Error('Essa pessoa não tem perfil social ativo.');
    const now = Date.now(); const nowIso = new Date(now).toISOString();
    if (data.action === 'bloquear') {
      await writeJson(blockPath(me, target), { blocker: me, blocked: target, createdAt: nowIso } satisfies SocialBlock);
      await removePaths([friendshipPath(me, target)]);
      return { ok: true };
    }
    if (data.action === 'desbloquear') { await removePaths([blockPath(me, target)]); return { ok: true }; }
    const blocks = await allBlocksOf(me);
    if (blockedIdsOf(blocks, me).has(target)) throw new Error('Não é possível interagir com essa pessoa.');
    const path = friendshipPath(me, target);
    const current = await readJson<Friendship>(path);
    const alive = current && friendshipAlive(current, now) ? current : null;
    if (data.action === 'pedir') {
      rateLimit(me, 'pedidosAmizade');
      if (alive) throw new Error(alive.status === 'amigos' ? 'Vocês já são amigos.' : 'Já existe um pedido entre vocês.');
      if (targetProfile?.paused) throw new Error('Essa pessoa pausou o social.');
      const [a, b] = me < target ? [me, target] : [target, me];
      const f: Friendship = { a, b, status: 'pendente', requestedBy: me, createdAt: nowIso, updatedAt: nowIso, expiresAt: new Date(now + FRIEND_REQUEST_EXPIRY_MS).toISOString() };
      if (!await writeJson(path, f)) throw new Error('Não consegui enviar o pedido.');
      return { ok: true };
    }
    if (data.action === 'aceitar') {
      if (!alive || alive.status !== 'pendente' || alive.requestedBy === me) throw new Error('Não há pedido dessa pessoa para aceitar.');
      if (!await writeJson(path, { ...alive, status: 'amigos', updatedAt: nowIso })) throw new Error('Não consegui aceitar agora.');
      return { ok: true };
    }
    // recusar / desfazer: apaga a relação, sem aviso à outra pessoa.
    if (alive) await removePaths([path]);
    return { ok: true };
  });

export const createSocialPost = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    kind: z.enum(['treino', 'texto']), text: z.string().min(1).max(POST_TEXT_MAX),
    confirmSensitive: z.boolean().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; const profile = await requireProfile(me);
    if (profile.paused) throw new Error('Seu social está pausado. Despause para postar.');
    rateLimit(me, 'posts');
    const text = cleanSocialText(data.text, POST_TEXT_MAX);
    if (!text) throw new Error('Escreva algo antes de postar.');
    const warnings = sensitiveWarnings(text);
    if (warnings.length && !data.confirmSensitive) throw new Error(`Isso parece conter ${warnings.join(', ')}. Confirme se quer postar mesmo assim.`);
    const now = Date.now();
    const id = `${new Date(now).toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 10)}`;
    const post: SocialPost = { id, authorId: me, kind: data.kind, text, createdAt: new Date(now).toISOString() };
    if (!await writeJson(`${ROOT}/posts/${id}.json`, post, false)) throw new Error('Não consegui postar agora.');
    return { post };
  });

export const deleteSocialPost = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ postId: z.string().min(1).max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const post = await readJson<SocialPost>(`${ROOT}/posts/${data.postId}.json`);
    if (!post || post.authorId !== context.userId) throw new Error('Post não encontrado.');
    await removePaths([`${ROOT}/posts/${data.postId}.json`]);
    return { ok: true };
  });

export const reactSocial = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ postId: z.string().min(1).max(80), kind: z.enum(REACTION_KINDS) }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; await requireProfile(me); rateLimit(me, 'reacoes');
    const post = await readJson<SocialPost>(`${ROOT}/posts/${data.postId}.json`);
    if (!post || post.deletedAt) throw new Error('Post não encontrado.');
    if (post.authorId !== me) {
      const [friendships, blocks] = await Promise.all([allFriendshipsOf(me), allBlocksOf(me)]);
      if (!friendIdsOf(friendships, me, Date.now()).has(post.authorId) || blockedIdsOf(blocks, me).has(post.authorId)) throw new Error('Só amigos podem reagir.');
    }
    const path = `${ROOT}/reactions/${data.postId}__${me}.json`;
    const current = await readJson<SocialReaction>(path);
    if (current?.kind === data.kind) await removePaths([path]);
    else await writeJson(path, { postId: data.postId, userId: me, kind: data.kind, createdAt: new Date().toISOString() } satisfies SocialReaction);
    return { ok: true };
  });

export const reportSocial = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    targetKind: z.enum(['post', 'perfil']), targetId: z.string().min(1).max(80),
    category: z.enum(REPORT_CATEGORIES),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId; await requireProfile(me); rateLimit(me, 'denuncias');
    const now = Date.now();
    const id = `${me}-${new Date(now).toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 8)}`;
    const ok = await writeJson(`${ROOT}/reports/${id}.json`, {
      id, reporterId: me, targetKind: data.targetKind, targetId: data.targetId,
      category: data.category, createdAt: new Date(now).toISOString(), status: 'aberta',
    }, false);
    if (!ok) throw new Error('Não consegui registrar a denúncia.');
    return { ok: true };
  });

export const deleteSocialIdentity = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const me = context.userId; const profile = await myProfile(me);
  if (!profile) return { ok: true };
  const [friendships, blocks, postPaths, reactionPaths] = await Promise.all([
    listFolder(`${ROOT}/friendships`), listFolder(`${ROOT}/blocks`),
    listFolder(`${ROOT}/posts`, 1000), listFolder(`${ROOT}/reactions`),
  ]);
  const myPosts = (await readMany<SocialPost>(postPaths)).filter(p => p.authorId === me).map(p => `${ROOT}/posts/${p.id}.json`);
  await removePaths([
    profilePath(me), usernamePath(profile.username), ...myPosts,
    ...friendships.filter(p => p.includes(me)), ...blocks.filter(p => p.includes(me)),
    ...reactionPaths.filter(p => p.endsWith(`__${me}.json`)),
  ]);
  return { ok: true };
});
