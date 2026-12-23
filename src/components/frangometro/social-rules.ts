// Social do Frangômetro — regras puras e testadas (fase 1).
// Princípio: para todos os usuários, opt-in, privado por padrão.
// Dado de saúde (peso, dieta, medidas, localização, horário exato) nunca entra.

export type SocialVisibility = 'privado' | 'amigos';
export type FriendshipState = 'nenhuma' | 'pedido-enviado' | 'pedido-recebido' | 'amigos' | 'bloqueado';

export const SOCIAL_MIN_AGE = 18;
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const BIO_MAX = 120;
export const POST_TEXT_MAX = 280;
export const COMMENT_MAX = 200;
// Limites por hora (aplicados também no servidor; aqui é a fonte única).
export const RATE_LIMITS = { pedidosAmizade: 10, posts: 6, comentarios: 30, reacoes: 60, denuncias: 10 } as const;
export const FRIEND_REQUEST_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000;

const RESERVED = new Set(['admin', 'administrador', 'frangometro', 'rael', 'suporte', 'oficial', 'moderador', 'sistema', 'root', 'null', 'undefined']);

/** Username: minúsculas, números, ponto e sublinhado; sem começar/terminar com separador. */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@/, '');
}
export function validUsername(raw: string): boolean {
  const u = normalizeUsername(raw);
  if (u.length < USERNAME_MIN || u.length > USERNAME_MAX) return false;
  if (RESERVED.has(u)) return false;
  return /^[a-z0-9](?:[a-z0-9._]*[a-z0-9])?$/.test(u) && !u.includes('..') && !u.includes('__');
}

/** Quem pode ver o perfil/feed de alguém. Bloqueio vence tudo; sem opt-in, ninguém. */
export function canViewSocial({ viewerId, ownerId, ownerOptedIn, friendship, blockedEitherWay }: {
  viewerId: string | null; ownerId: string; ownerOptedIn: boolean;
  friendship: FriendshipState; blockedEitherWay: boolean;
}): boolean {
  if (!viewerId) return false;
  if (viewerId === ownerId) return true;
  if (blockedEitherWay || friendship === 'bloqueado') return false;
  if (!ownerOptedIn) return false;
  return friendship === 'amigos';
}

/** Busca: só por username exato e só se a pessoa ligou a descoberta. */
export function canDiscover({ discoverable, blockedEitherWay }: { discoverable: boolean; blockedEitherWay: boolean }): boolean {
  return discoverable && !blockedEitherWay;
}

export type FriendshipAction = 'pedir' | 'aceitar' | 'recusar' | 'desfazer' | 'bloquear' | 'desbloquear';
/** Máquina de estados da amizade mútua. Recusar volta a 'nenhuma' sem aviso. */
export function nextFriendship(state: FriendshipState, action: FriendshipAction): FriendshipState | null {
  if (action === 'bloquear') return 'bloqueado';
  if (state === 'bloqueado') return action === 'desbloquear' ? 'nenhuma' : null;
  switch (action) {
    case 'pedir': return state === 'nenhuma' ? 'pedido-enviado' : null;
    case 'aceitar': return state === 'pedido-recebido' ? 'amigos' : null;
    case 'recusar': return state === 'pedido-recebido' ? 'nenhuma' : null;
    case 'desfazer': return state === 'amigos' || state === 'pedido-enviado' ? 'nenhuma' : null;
    default: return null;
  }
}

const SENSITIVE_PATTERNS: { re: RegExp; motivo: string }[] = [
  { re: /\b\d{2,3}([.,]\d)?\s?kg\b/i, motivo: 'peso' },
  { re: /\b\d{3,4}\s?kcal\b/i, motivo: 'calorias' },
  { re: /\b\d{2}\s?\d{4,5}[- ]?\d{4}\b/, motivo: 'telefone' },
  { re: /[\w.+-]+@[\w-]+\.[\w.]+/, motivo: 'e-mail' },
  { re: /\b(rua|avenida|av\.|bairro|cep)\b/i, motivo: 'endereço' },
  { re: /https?:\/\/|www\./i, motivo: 'link' },
];
/** Aviso antes de publicar: padrão óbvio de dado sensível ou link em conta nova. */
export function sensitiveWarnings(text: string): string[] {
  return SENSITIVE_PATTERNS.filter(p => p.re.test(text)).map(p => p.motivo);
}

export function cleanSocialText(raw: string, max: number): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Post de treino compartilhável: só resumo genérico, sem horário exato nem carga detalhada por padrão. */
export function shareableWorkoutPost({ workoutName, durationMin, showDuration }: {
  workoutName: string; durationMin: number | null; showDuration: boolean;
}): string {
  const name = cleanSocialText(workoutName, 60) || 'Treino';
  return showDuration && durationMin && durationMin > 0 ? `${name} feito hoje · ${Math.round(durationMin)} min` : `${name} feito hoje`;
}

/** Dia da cutucada do Rael: 1 por amigo por dia, virada em America/Bahia
 *  (mesma regra da migration; a chave primária do banco é a trava real). */
export function nudgeDayKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bahia', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

/** Janela deslizante simples para rate limit (servidor é a autoridade). */
export function withinRateLimit(timestamps: number[], limitPerHour: number, now: number): boolean {
  return timestamps.filter(t => now - t < 60 * 60 * 1000).length < limitPerHour;
}
