// Perfil social ao tocar numa pessoa: quem pode ver, o que aparece e o que
// nunca aparece. Regra pura e testada; o servidor aplica, a tela só mostra.
// Peso, dieta, calorias, carga, localização e horário NUNCA entram aqui.

import { achievementsFor, checkinStreak, type Achievement } from './social-retention';

export type ProfileRelation =
  | 'eu' | 'amigo' | 'pedido-recebido' | 'pedido-enviado' | 'grupo' | 'buscavel' | 'nenhuma';

export type ProfileGateInput = {
  meId: string;
  targetId: string;
  targetPaused: boolean;
  mePaused: boolean;
  blockedEither: boolean;
  friendship: 'amigos' | 'pendente' | null;
  requestedByMe: boolean;
  sharedGroups: number;
  discoverable: boolean;
};

/** Relação de quem olha com quem é olhado (para o selo e as ações da folha). */
export function profileRelation(i: ProfileGateInput): ProfileRelation {
  if (i.meId === i.targetId) return 'eu';
  if (i.friendship === 'amigos') return 'amigo';
  if (i.friendship === 'pendente') return i.requestedByMe ? 'pedido-enviado' : 'pedido-recebido';
  if (i.sharedGroups > 0) return 'grupo';
  if (i.discoverable) return 'buscavel';
  return 'nenhuma';
}

/**
 * Perfil só abre para: a própria pessoa, amigo aceito, pedido pendente
 * (para decidir com calma), quem divide um grupo privado, ou quem ligou
 * "podem me achar pelo @". Bloqueio de qualquer lado fecha. Perfil pausado
 * some para os outros; social pausado de quem olha também não abre perfil
 * de ninguém. Estranho sem relação nunca vê foto, bio nem conquistas.
 */
export function canViewSocialProfile(i: ProfileGateInput): boolean {
  if (i.meId === i.targetId) return true;
  if (i.mePaused || i.targetPaused || i.blockedEither) return false;
  return profileRelation(i) !== 'nenhuma';
}

export const PROFILE_RELATION_LABELS: Record<ProfileRelation, string> = {
  eu: 'Esse é você',
  amigo: 'Seu amigo',
  'pedido-recebido': 'Quer ser seu amigo',
  'pedido-enviado': 'Pedido enviado',
  grupo: 'Da sua granja',
  buscavel: 'Achado pelo @',
  nenhuma: '',
};

/** Foto do perfil social: caminho próprio no bucket privado, padrão fechado. */
export function validSocialAvatarPath(path: string, userId: string): boolean {
  return new RegExp(`^${userId}/avatar/[0-9a-f-]{36}\\.jpg$`).test(path);
}

export type ProfileCheckin = { localDate: string; kind: string; invalidated?: boolean | null };

export type ProfileAchievements = {
  workouts: number;
  restDays: number;
  streak: number;
  badges: Achievement[];
};

/**
 * Conquistas do perfil derivadas só dos check-ins que quem olha já pode ver
 * (grupos divididos; a própria pessoa vê os dela todos). Presença e descanso,
 * nunca carga. Check-in invalidado não conta.
 */
export function profileAchievements(checkins: ProfileCheckin[], today: string): ProfileAchievements {
  const alive = checkins.filter(k => !k.invalidated);
  const workouts = alive.filter(k => k.kind === 'treino').length;
  const restDays = alive.filter(k => k.kind === 'descanso').length;
  const streak = checkinStreak(alive.map(k => k.localDate), today);
  const badges = achievementsFor({ workouts, restDays, percent: 0, points: 0 })
    .filter(a => a.id !== 'metade' && a.id !== 'meta');
  if (streak >= 3) badges.push({ id: 'sequencia', label: `${streak} dias seguidos`, hint: 'Check-in atrás de check-in, sem falhar com o sofá.' });
  return { workouts, restDays, streak, badges };
}

// --- Pacote perfil social: status do dia, privacidade, link/QR, temporadas ---

export type StatusKind = 'treinei' | 'descanso' | 'mais-tarde';
export const STATUS_KINDS: StatusKind[] = ['treinei', 'descanso', 'mais-tarde'];
export const STATUS_LABELS: Record<StatusKind, string> = {
  treinei: 'Treinei hoje',
  descanso: 'Descanso hoje',
  'mais-tarde': 'Vou mais tarde',
};

export type ProfileVisibility = 'amigos' | 'granja' | 'ninguem';
export const VISIBILITY_LABELS: Record<ProfileVisibility, string> = {
  amigos: 'Só amigos',
  granja: 'Amigos e minha granja',
  ninguem: 'Ninguém',
};

/**
 * Quem vê status/conquistas conforme a escolha da pessoa. 'amigos' = só
 * amizade aceita; 'granja' = amigo ou quem divide grupo; 'ninguem' = só a
 * própria pessoa. Pedido pendente e buscável nunca veem, em nenhum nível:
 * status é do dia e conquista é histórico, não vitrine pra estranho.
 */
export function canSeeProfileExtra(visibility: ProfileVisibility, relation: ProfileRelation): boolean {
  if (relation === 'eu') return true;
  if (visibility === 'ninguem') return false;
  if (relation === 'amigo') return true;
  return visibility === 'granja' && relation === 'grupo';
}

/** Status é manual e do dia: vale só na data em que a pessoa marcou. */
export function statusOfDay(
  kind: string | null | undefined,
  date: string | null | undefined,
  today: string,
): StatusKind | null {
  if (!kind || date !== today) return null;
  return (STATUS_KINDS as string[]).includes(kind) ? kind as StatusKind : null;
}

/** Token do link/QR do perfil: 24 chars do alfabeto sem ambiguidade. */
export const PROFILE_LINK_TOKEN_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{24}$/;
export function profileLinkUrl(origin: string, token: string): string {
  return `${origin.replace(/\/$/, '')}/frangada?perfil=${token}`;
}
export function profileLinkTokenFromSearch(search: string): string | null {
  const token = new URLSearchParams(search).get('perfil')?.trim().toUpperCase() ?? '';
  return PROFILE_LINK_TOKEN_RE.test(token) ? token : null;
}

export type SeasonAchievement = {
  challengesJoined: number;
  challengesFinished: number;
  titles: string[];
};

/**
 * Temporadas no perfil: desafios que a pessoa entrou e os que já fecharam
 * (ends_on < hoje) com check-in dela. Título é de constância, nunca de
 * carga: terminou temporada = apareceu até o fim.
 */
export function seasonAchievements(
  seasons: { endsOn: string; checkins: number }[],
  today: string,
): SeasonAchievement {
  const finished = seasons.filter(s => s.endsOn < today && s.checkins > 0);
  const titles: string[] = [];
  if (finished.length >= 1) titles.push('Terminou uma temporada');
  if (finished.length >= 3) titles.push('Veterano da granja');
  if (seasons.length >= 5) titles.push('Colecionador de desafios');
  return { challengesJoined: seasons.length, challengesFinished: finished.length, titles };
}
