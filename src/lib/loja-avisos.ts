// Avisos da Loja do Frango: presença constante, interrupção nunca.
//
// Pedido do Lucas (23/12/2026): avisar as pessoas, sempre que der, pra
// comprar pelo link de afiliado dele quando forem comprar whey/suplemento,
// porque isso ajuda a manter o Frangômetro — sem spam.
//
// Como o "constante sem spam" funciona aqui:
// - Na Loja, o aviso é fixo e visível (hero com frase do dia + rodapé de
//   transparência + botão "pelo meu link" em cada oferta). Quem entrou na
//   Loja já está no lugar certo; não precisa interromper ninguém.
// - Fora da Loja, um lembrete discreto no máximo 1x a cada 3 dias, só em
//   Hoje/Evolução, nunca durante treino, nunca no primeiro dia de uso.
// - Dispensou: 14 dias de silêncio. Clicou e foi pra Loja: 7 dias de
//   silêncio (a pessoa já sabe onde fica). Sem contagem regressiva, sem
//   urgência inventada, sem promessa de saúde: o preço é o mesmo pra quem
//   compra e a loja paga a comissão.

/** Frases do Rael pro hero da Loja e pro lembrete. Rodízio por dia. */
export const LOJA_AVISOS = [
  'Vai comprar whey ou suplemento? Pelo meu link não custa mais pra você e ajuda a manter o Frangômetro vivo.',
  'Preço conferido aqui, compra na loja pelo meu link: você paga o mesmo e eu ganho uma comissão pra manter o app.',
  'Se for repor a creatina, passa pela Loja do Frango antes: cupom quando tem, e o link ajuda a manter a granja.',
  'Comprar pelo meu link é o jeito mais fácil de apoiar o Frangômetro sem gastar um real a mais.',
  'Whey, creatina e acessório com preço conferido. Pelo meu link, a loja me paga a comissão e você não paga mais por isso.',
  'A Loja do Frango existe pra isso: oferta boa pra você e, pelo meu link, comissão pra manter o app de pé pra todo mundo.',
  'Antes de fechar o carrinho em outro lugar, confere a Loja: se o preço estiver bom, meu link agradece.',
] as const;

/** Frase determinística do dia (mesma o dia todo, troca à meia-noite local). */
export function lojaAvisoDoDia(now: number): string {
  const d = new Date(now);
  const dayIndex = Math.floor(
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000,
  );
  const i = ((dayIndex % LOJA_AVISOS.length) + LOJA_AVISOS.length) % LOJA_AVISOS.length;
  return LOJA_AVISOS[i]!;
}

export const LOJA_REMINDER_MIN_GAP_MS = 3 * 24 * 60 * 60 * 1000;
export const LOJA_REMINDER_DISMISS_MS = 14 * 24 * 60 * 60 * 1000;
export const LOJA_REMINDER_VISIT_MS = 7 * 24 * 60 * 60 * 1000;
export const LOJA_REMINDER_FIRST_DAY_MS = 24 * 60 * 60 * 1000;

export interface LojaReminderState {
  /** Primeira vez que o app viu esta pessoa (epoch ms); null = agora. */
  firstSeenAt: number | null;
  lastShownAt: number | null;
  dismissedAt: number | null;
  visitedLojaAt: number | null;
}

export interface LojaReminderContext {
  now: number;
  /** Página atual do app ('hoje', 'comer', 'treino', 'frangada', 'ofertas', ...). */
  page: string;
  /** Treino em andamento: nunca interromper. */
  workoutActive: boolean;
}

/** Páginas onde o lembrete pode aparecer. Loja não precisa, treino não pode. */
export const LOJA_REMINDER_PAGES = ['hoje', 'evolucao'] as const;

export function shouldShowLojaReminder(
  state: LojaReminderState,
  ctx: LojaReminderContext,
): boolean {
  if (ctx.workoutActive) return false;
  if (!(LOJA_REMINDER_PAGES as readonly string[]).includes(ctx.page)) return false;
  // Pessoa nova conhece o app primeiro; loja depois.
  if (state.firstSeenAt === null || ctx.now - state.firstSeenAt < LOJA_REMINDER_FIRST_DAY_MS) {
    return false;
  }
  if (state.dismissedAt !== null && ctx.now - state.dismissedAt < LOJA_REMINDER_DISMISS_MS) {
    return false;
  }
  if (state.visitedLojaAt !== null && ctx.now - state.visitedLojaAt < LOJA_REMINDER_VISIT_MS) {
    return false;
  }
  if (state.lastShownAt !== null && ctx.now - state.lastShownAt < LOJA_REMINDER_MIN_GAP_MS) {
    return false;
  }
  return true;
}
