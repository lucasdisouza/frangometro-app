// Social fase 1 — tipos e regras puras do armazenamento (documentos JSON no
// storage privado, só o servidor lê/escreve; sem tabela nova no banco).
// Autorização de verdade é revalidada no servidor em cada ação.

export type SocialProfile = {
  userId: string; username: string; displayName: string; bio: string;
  discoverable: boolean; shareWorkouts: boolean; paused: boolean;
  createdAt: string; updatedAt: string;
};
export type Friendship = {
  a: string; b: string; status: 'pendente' | 'amigos'; requestedBy: string;
  createdAt: string; updatedAt: string; expiresAt: string;
};
export type SocialPost = {
  id: string; authorId: string; kind: 'treino' | 'texto'; text: string;
  createdAt: string; deletedAt?: string;
};
export type SocialReaction = { postId: string; userId: string; kind: string; createdAt: string };
export type SocialBlock = { blocker: string; blocked: string; createdAt: string };

export const REACTION_KINDS = [
  'frango', 'respeito', 'sofa-chorou', 'galo', 'constancia',
  'orgulho', 'voltei', 'descanso-conta', 'sem-pressa',
] as const;
export const REACTION_LABELS: Record<string, string> = {
  frango: 'Frango!', respeito: 'Respeito', 'sofa-chorou': 'O sofá chorou',
  galo: 'Virou galo', constancia: 'Constância!', orgulho: 'Orgulho da granja',
  voltei: 'Voltou!', 'descanso-conta': 'Descanso conta', 'sem-pressa': 'Sem pressa, firme',
};
export const REPORT_CATEGORIES = ['assedio', 'spam', 'conteudo-inadequado', 'outro'] as const;

/** Chave única do par, independente de quem pediu. */
export function pairKey(x: string, y: string): string {
  return x < y ? `${x}__${y}` : `${y}__${x}`;
}
export function otherOf(f: Friendship, me: string): string {
  return f.a === me ? f.b : f.a;
}
/** Pedido pendente vencido não vale mais (30 dias). */
export function friendshipAlive(f: Friendship, now: number): boolean {
  return f.status === 'amigos' || Date.parse(f.expiresAt) > now;
}
export function friendIdsOf(friendships: Friendship[], me: string, now: number): Set<string> {
  const ids = new Set<string>();
  for (const f of friendships) if (f.status === 'amigos' && friendshipAlive(f, now)) ids.add(otherOf(f, me));
  return ids;
}
export function blockedIdsOf(blocks: SocialBlock[], me: string): Set<string> {
  const ids = new Set<string>();
  for (const b of blocks) {
    if (b.blocker === me) ids.add(b.blocked);
    if (b.blocked === me) ids.add(b.blocker);
  }
  return ids;
}
/** Feed privado: só meu post ou de amigo mútuo, sem bloqueio, autor não pausado, não apagado, não denunciado por mim. */
export function postVisibleTo(post: SocialPost, me: string, friendIds: Set<string>, blockedIds: Set<string>, authorPaused: boolean, reportedByMe: Set<string>): boolean {
  if (post.deletedAt) return false;
  if (reportedByMe.has(post.id)) return false;
  if (post.authorId === me) return true;
  if (blockedIds.has(post.authorId) || authorPaused) return false;
  return friendIds.has(post.authorId);
}
export function reactionSummary(reactions: SocialReaction[], postId: string, me: string) {
  const counts: Record<string, number> = {};
  let mine: string | null = null;
  for (const r of reactions) {
    if (r.postId !== postId) continue;
    counts[r.kind] = (counts[r.kind] ?? 0) + 1;
    if (r.userId === me) mine = r.kind;
  }
  return { counts, mine };
}
export function publicProfile(p: SocialProfile) {
  return { userId: p.userId, username: p.username, displayName: p.displayName, bio: p.bio, discoverable: p.discoverable, paused: p.paused };
}
