// Memes do check-in: templates, frases do Rael e selos de reação.
// Regras puras e testáveis; a imagem é montada no aparelho (checkin-meme.tsx),
// nada sai do celular sem a pessoa compartilhar. Sem peso, carga ou localização.

import { RAEL_MEME_PHRASES, RAEL_REST_PHRASES } from '@/lib/rael-phrases';
import { REACTION_KINDS, REACTION_LABELS } from '@/lib/social-store';

export type MemeKind = 'treino' | 'descanso';

export type MemeTemplate = {
  id: string;
  label: string;
  /** Pose padrão do Rael (chave de suppliedRaelImages). */
  pose: string;
  /** Fundo quando não há foto da pessoa. */
  bg: string;
  ink: string;
  /** Onde a frase mora: faixa de cima, faixa de baixo ou balão. */
  layout: 'topo' | 'base' | 'balao' | 'provocacao';
};

export const MEME_TEMPLATES: MemeTemplate[] = [
  { id: 'classico', label: 'Clássico', pose: 'levantando-halter', bg: '#F6E58D', ink: '#0a0a0a', layout: 'base' },
  { id: 'provocacao', label: 'Provocação', pose: 'provocando', bg: '#0a0a0a', ink: '#F6E58D', layout: 'provocacao' },
  { id: 'vitoria', label: 'Vitória', pose: 'comemorando-com-confete', bg: '#F6E58D', ink: '#0a0a0a', layout: 'topo' },
  { id: 'balao', label: 'Balão do Rael', pose: 'maos-na-cintura', bg: '#fff7d6', ink: '#0a0a0a', layout: 'balao' },
  { id: 'descanso', label: 'Descanso', pose: 'dormindo', bg: '#dbeafe', ink: '#0a0a0a', layout: 'base' },
];

export const MEME_POSES: [string, string][] = [
  ['levantando-halter', 'Halter'], ['biceps', 'Bíceps'], ['galo-alfa', 'Galo alfa'],
  ['comemorando-com-confete', 'Festa'], ['provocando', 'Provocando'], ['olhando-de-lado', 'De lado'],
  ['cansado', 'Cansado'], ['dormindo', 'Dormindo'], ['correndo', 'Correndo'], ['', 'Sem Rael'],
];

/** Frases do banco compartilhado do Rael (src/lib/rael-phrases.ts). */
export const MEME_PHRASES: Record<MemeKind, readonly string[]> = {
  treino: RAEL_MEME_PHRASES,
  descanso: RAEL_REST_PHRASES,
};

/** Selos de reação: as mesmas reações do feed e dos check-ins. */
export const MEME_REACTIONS = REACTION_KINDS.map(id => ({ id, label: REACTION_LABELS[id] ?? id }));
export type MemeReactionId = (typeof REACTION_KINDS)[number];

export const memeTemplate = (id: string): MemeTemplate =>
  MEME_TEMPLATES.find(t => t.id === id) ?? MEME_TEMPLATES[0]!;

/** Template sugerido pelo tipo de check-in. */
export const defaultTemplate = (kind: MemeKind): string =>
  kind === 'descanso' ? 'descanso' : 'classico';

/** Frase determinística a partir de uma semente (ex.: data + desafio), pra não repetir todo dia. */
export function pickPhrase(kind: MemeKind, seed: string): string {
  const list = MEME_PHRASES[kind];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return list[h % list.length]!;
}

/** Próxima frase da lista (botão "outra frase"), sem repetir a atual. */
export function nextPhrase(kind: MemeKind, current: string): string {
  const list = MEME_PHRASES[kind];
  const i = list.indexOf(current);
  return list[(i + 1) % list.length]!;
}

export type MemeContext = {
  kind: MemeKind;
  challengeTitle?: string;
  groupName?: string;
  /** % da meta pessoal no desafio, quando houver. */
  percent?: number;
  dateLabel: string;
};

/** Linha de contexto desenhada no meme. Só o que a pessoa já mostra no grupo. */
export function memeContextLine(ctx: MemeContext): string {
  const parts = [ctx.kind === 'treino' ? 'Check-in de treino' : 'Descanso planejado'];
  if (ctx.challengeTitle) parts.push(ctx.challengeTitle);
  if (typeof ctx.percent === 'number') parts.push(`${Math.round(ctx.percent)}% da minha meta`);
  parts.push(ctx.dateLabel);
  return parts.join(' · ');
}

/** Legenda pronta pra acompanhar a imagem compartilhada. */
export function memeCaption(ctx: MemeContext, phrase: string, reaction?: string): string {
  const lines = [phrase.trim(), memeContextLine(ctx)];
  if (reaction) lines.push(reaction);
  lines.push('Feito no Frangômetro 🐔');
  return lines.filter(Boolean).join('\n');
}
