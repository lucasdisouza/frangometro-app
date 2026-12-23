// Crescimento do social do Frangômetro: loops virais, retenção e monetização
// em regras puras e testáveis. Princípios inegociáveis:
// - constância > carga; descanso planejado conta; nada de peso/caloria no social;
// - convite é sempre ação explícita da pessoa (sem spam, sem importar contatos);
// - núcleo social/competição grátis para sempre; pago nunca compra vantagem no ranking.

export const FRANGOMETRO_URL = 'https://frangometro.frangometro.workers.dev';

/** Mensagem pronta para WhatsApp/Instagram: o loop viral principal (grupo -> convite -> grupo). */
export function inviteMessage(groupName: string, code: string): string {
  const group = groupName.trim() || 'minha Frangada';
  return [
    `🐔 Entrei pra "${group}" no Frangômetro e quero você no desafio.`,
    'Aqui não ganha quem levanta mais peso: ganha quem aparece. O ranking é a % da meta de cada um, e descanso planejado também conta.',
    `Código do grupo: ${code.trim().toUpperCase()} (vale 7 dias)`,
    `Entra aqui: ${FRANGOMETRO_URL} › barra de baixo › Frangada`,
    'O sofá já tá preocupado. 🛋️',
  ].join('\n');
}

/** Texto de resultado compartilhável (story/status): prova social sem expor saúde. */
export function resultShareMessage(input: {
  challengeTitle: string; percent: number; position?: number; cooperative?: boolean;
}): string {
  const percent = Math.max(0, Math.min(100, Math.round(input.percent)));
  const rank = input.position && input.position > 0 ? ` · ${input.position}º no ranking` : '';
  const mode = input.cooperative ? 'todo mundo junto, ninguém ficou pra trás' : 'constância, não carga';
  return `🐔 ${percent}% da minha meta no desafio "${input.challengeTitle.trim()}"${rank} — ${mode}. `
    + `Vem pra Frangada: ${FRANGOMETRO_URL}`;
}

export type RaelWeeklyChallenge = {
  id: string; title: string; hook: string; mode: 'constancia' | 'cooperativo' | 'equipes';
  durationDays: 7; suggestedWeeklyGoal: number;
};

// Rotação de 8 semanas: resolve o feed/grupo vazio e cria ritual semanal (retenção).
export const RAEL_WEEKLY_CHALLENGES: RaelWeeklyChallenge[] = [
  { id: 'sem-fugir', title: '7 dias sem fugir', hook: 'Aparece na sua meta. Só isso. O sofá que lute.', mode: 'constancia', durationDays: 7, suggestedWeeklyGoal: 3 },
  { id: 'todo-mundo-junto', title: 'Ninguém fica pra trás', hook: 'Meta do grupo: se um cai, o grupo puxa. Sem vergonha, com zoeira.', mode: 'cooperativo', durationDays: 7, suggestedWeeklyGoal: 3 },
  { id: 'frangos-vs-sofa', title: 'Frangos x Sofá', hook: 'Duas equipes, média da meta de cada um. Time grande não ganha por volume.', mode: 'equipes', durationDays: 7, suggestedWeeklyGoal: 3 },
  { id: 'descanso-conta', title: 'Descansar também é treino', hook: 'Check-in de descanso planejado vale ponto. Excesso não ganha nada aqui.', mode: 'constancia', durationDays: 7, suggestedWeeklyGoal: 4 },
  { id: 'primeira-semana', title: 'Primeira semana do frango', hook: 'Meta baixinha, vitória de verdade. Quem treina 2x compete de igual.', mode: 'constancia', durationDays: 7, suggestedWeeklyGoal: 2 },
  { id: 'grupo-fechado', title: 'Frangada fechada', hook: 'O grupo inteiro batendo 80% da meta. Print do ranking no fim, se quiser.', mode: 'cooperativo', durationDays: 7, suggestedWeeklyGoal: 3 },
  { id: 'revanche', title: 'Revanche da semana passada', hook: 'Mesma meta, nova chance. Ranking zera, a rivalidade não.', mode: 'constancia', durationDays: 7, suggestedWeeklyGoal: 3 },
  { id: 'firma-fitness', title: 'Firma fitness', hook: 'Equipes da firma/academia: ganha quem aparece, não quem é atleta.', mode: 'equipes', durationDays: 7, suggestedWeeklyGoal: 2 },
];

/** Desafio do Rael da semana (determinístico por semana ISO, igual para todo mundo). */
export function raelWeeklyChallenge(dateISO: string): RaelWeeklyChallenge {
  const d = new Date(`${dateISO.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return RAEL_WEEKLY_CHALLENGES[0]!;
  const day = (d.getUTCDay() + 6) % 7; // segunda = 0
  const thursday = new Date(d); thursday.setUTCDate(d.getUTCDate() - day + 3);
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((thursday.getTime() - yearStart.getTime()) / 86400000 - 3
    + ((yearStart.getUTCDay() + 6) % 7)) / 7);
  return RAEL_WEEKLY_CHALLENGES[((week % 8) + 8) % 8]!;
}

export type ActivationState = {
  hasProfile: boolean; friends: number; groups: number;
  inChallenge: boolean; checkins: number; invitedSomeone: boolean;
};

/** Próximo passo de ativação: uma ação por vez, na ordem que cria hábito + loop. */
export function nextActivationStep(s: ActivationState): { id: string; label: string } | null {
  if (!s.hasProfile) return { id: 'perfil', label: 'Cria seu @ pra entrar no social' };
  if (s.groups === 0 && s.friends === 0) return { id: 'grupo', label: 'Cria uma Frangada ou entra com código de convite' };
  if (!s.inChallenge) return { id: 'desafio', label: 'Entra num desafio e escolhe sua meta semanal' };
  if (s.checkins === 0) return { id: 'checkin', label: 'Faz o primeiro check-in: treino ou descanso planejado' };
  if (!s.invitedSomeone) return { id: 'convite', label: 'Convida uma pessoa: desafio bom é desafio com rival' };
  return null;
}

export type RetentionNudge = { id: string; text: string } | null;

/**
 * Empurrão de retenção sem spam e sem culpa: no máximo 2/semana, nunca cobrando
 * excesso, e silêncio quando a pessoa já está na meta.
 */
export function retentionNudge(input: {
  daysSinceCheckin: number; goalPercent: number; challengeEndsInDays: number | null;
  nudgesThisWeek: number; restPlannedToday?: boolean;
}): RetentionNudge {
  if (input.nudgesThisWeek >= 2 || input.restPlannedToday) return null;
  if (input.challengeEndsInDays !== null && input.challengeEndsInDays >= 0
    && input.challengeEndsInDays <= 1 && input.goalPercent < 100) {
    return { id: 'reta-final', text: 'Reta final do desafio: um check-in hoje ainda muda seu ranking. 🐔' };
  }
  if (input.daysSinceCheckin >= 4 && input.goalPercent < 100) {
    return { id: 'sumido', text: 'O Rael notou seu sumiço. Volta com a meta que der: constância, não perfeição.' };
  }
  if (input.daysSinceCheckin >= 2 && input.goalPercent >= 50 && input.goalPercent < 100) {
    return { id: 'quase-la', text: 'Você tá a um check-in de bater a meta da semana. O sofá tá torcendo contra.' };
  }
  return null;
}

/** Coeficiente viral: convites que viraram membro ativo por usuário ativo. Meta inicial: > 0,3. */
export function viralCoefficient(input: { invitesSent: number; joinedFromInvites: number; activeUsers: number }): number {
  if (input.activeUsers <= 0) return 0;
  return Math.round((input.joinedFromInvites / input.activeUsers) * 1000) / 1000;
}

// Monetização sem pay-to-win: o que é grátis é o coração; pago é cosmético/admin/conveniência.
export const FREE_FOREVER = [
  'perfil @, amigos mútuos e feed privado',
  'grupos privados e convite por código',
  'desafios de constância, cooperativo e equipes',
  'ranking por % da meta pessoal e check-in treino/descanso',
  'reações, comentários e desafio semanal do Rael',
] as const;

export const PREMIUM_CANDIDATES = [
  'temas/molduras do Rael e avatar animado (cosmético)',
  'grupos maiores e vários desafios simultâneos (admin)',
  'relatório do grupo para academia/personal (B2B, sem dado de saúde)',
  'desafio patrocinado por marca local, sempre rotulado',
  'histórico longo de temporadas e troféus da Frangada',
] as const;

export const NEVER_SELL = [
  'pontos, posição no ranking ou check-in extra',
  'peso, dieta, calorias ou qualquer dado de saúde',
  'feed público algorítmico ou alcance pago',
  'contatos, telefone ou lista de amigos',
] as const;
