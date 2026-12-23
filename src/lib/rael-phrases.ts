// Banco de frases do Rael para memes, posts, reações e provocações da Frangada.
// Regra da casa: a piada mira o sofá, a desculpa e o check-in — nunca corpo,
// peso, idade, gênero, deficiência ou qualquer característica da pessoa.
// Constância vale mais que carga; descanso planejado também é vitória.

export const RAEL_MEME_PHRASES = [
  'Treinei. O sofá ficou ofendido.',
  'Hoje o frango virou galo.',
  'Treino feito, fome liberada.',
  'Pintinho de ontem, galo de hoje.',
  'Minha única meta: voltar amanhã.',
  'Difícil? Levantei mesmo assim.',
  'O boné do Rael aprova.',
  'Vim, vi, suei, voltei pra casa.',
  'O sofá tentou negociar. Perdeu.',
  'Check-in feito, desculpa desempregada.',
  'Não foi fácil. Foi feito.',
  'A preguiça pediu arrego.',
  'Hoje eu ganhei de mim mesmo.',
  'Treino curto também é treino.',
  'Apareci. Isso já é meio caminho.',
  'O espelho viu. O Rael também.',
  'Sem plateia, sem desculpa, sem drama.',
  'A meta era aparecer. Apareci.',
  'Frango que treina vira lenda da granja.',
  'Um dia de cada vez, um check-in de cada vez.',
  'Amanhã eu agradeço o eu de hoje.',
  'Não contei vantagem. Contei série.',
  'O relógio tentou atrasar. Eu fui mesmo assim.',
  'Treino feito antes da desculpa acordar.',
  'Hoje a granja inteira ouviu o galo cantar.',
  'Pequeno passo, barulho grande.',
  'Se era pra desistir, esqueci o caminho.',
  'Constância: meu superpoder sem capa.',
  'Fui no meu ritmo. Cheguei do mesmo jeito.',
  'O sofá guardou meu lugar. Não vou usar.',
  'Dia comum, decisão incomum: treinar.',
  'Não preciso ser o maior. Preciso voltar.',
  'Treinei do meu jeito, no meu tempo.',
  'A desculpa chegou atrasada e perdeu a vaga.',
  'Hoje o check-in falou mais alto.',
  'Galo não nasce pronto. Galo aparece.',
] as const;

export const RAEL_PROVOCATION_PHRASES = [
  'O sofá tá te chamando pelo nome. Vai responder?',
  'Sua desculpa de hoje já fez check-in?',
  'O eu de amanhã tá torcendo. Não decepciona o coitado.',
  'Ranking não morde. Só mostra quem apareceu.',
  'Treino curto conta. Desculpa longa, não.',
  'A meta é sua, do seu tamanho. Bora cumprir ela?',
  'Quem some da Frangada vira lenda urbana da granja.',
  'Descanso planejado conta. Sumir sem avisar, não.',
  'O check-in de hoje não se faz sozinho. Eu tentei.',
  'Não precisa vencer ninguém. Só não perde pra desculpa.',
  'A preguiça tá invicta contra quem não aparece.',
  'Seu grupo já treinou a língua falando de você. E o check-in?',
  'Hoje é dia de treino ou de descanso de propósito?',
  'A constância tá te esperando na porta, de boné.',
  'Um check-in pequeno ainda humilha uma desculpa enorme.',
  'O sofá apostou em você. Vai deixar ele ganhar?',
  'Meta pessoal não compara corpo. Compara presença.',
  'Quem volta depois de falhar merece ponto em dobro no coração.',
  'A Frangada não quer perfeição. Quer presença.',
  'Seu próximo check-in tá com saudade.',
  'Desculpa boa é a que a gente aposenta.',
  'O ranking zerou a vergonha: todo mundo recomeça igual.',
  'Treinar no seu ritmo ainda é treinar. Aparece.',
  'O Rael provocou, mas com carinho e água do lado.',
] as const;

export const RAEL_ENCOURAGEMENT_PHRASES = [
  'Orgulho da granja inteira.',
  'Isso é constância de verdade.',
  'Voltar é a parte mais forte do treino.',
  'No seu ritmo, do seu jeito: vale igual.',
  'Quem aparece já venceu a parte chata.',
  'Descansar de propósito também é disciplina.',
  'Um dia de cada vez funciona mesmo.',
  'Seu eu de amanhã já tá agradecendo.',
  'Pequeno hoje, hábito amanhã.',
  'Sem pressa e sem pausa na vontade.',
  'A meta era sua e você respeitou ela.',
  'Falhou um dia? O próximo ainda é seu.',
  'Presença vale mais que perfeição.',
  'O Rael viu e aprovou com o boné.',
  'Isso aqui é galo cantando baixo e firme.',
  'Treino feito do seu jeito conta dobrado no orgulho.',
  'A granja inteira tá torcendo por você.',
  'Começar de novo também é começar.',
  'Seu ritmo não precisa de permissão.',
  'Hoje você cuidou de você. Simples assim.',
] as const;

export const RAEL_REST_PHRASES = [
  'Descanso planejado: o sofá hoje é aliado.',
  'Recuperar também é treinar a cabeça.',
  'Hoje a vitória é não exagerar.',
  'Pausa com propósito, sem culpa.',
  'O galo descansa pra cantar amanhã.',
  'Check-in de descanso feito. Orgulho mantido.',
  'Corpo cuidado hoje, treino melhor amanhã.',
  'Descansar não apaga constância nenhuma.',
  'Hoje o plano era parar. Plano cumprido.',
  'Sem culpa: recuperação faz parte do jogo.',
  'O Rael aprova o descanso com água e sono.',
  'Amanhã a granja te espera, sem pressa.',
] as const;

export type RaelPhraseCategory = 'meme' | 'provocacao' | 'incentivo' | 'descanso';

export const RAEL_PHRASES: Record<RaelPhraseCategory, readonly string[]> = {
  meme: RAEL_MEME_PHRASES,
  provocacao: RAEL_PROVOCATION_PHRASES,
  incentivo: RAEL_ENCOURAGEMENT_PHRASES,
  descanso: RAEL_REST_PHRASES,
};

/** Frase determinística pelo índice: tocar de novo avança sem repetir na sequência. */
export function raelPhrase(category: RaelPhraseCategory, index: number): string {
  const list = RAEL_PHRASES[category];
  const i = ((Math.trunc(index) % list.length) + list.length) % list.length;
  return list[i]!;
}

/** Rodízio dos posts: meme, provocação leve e incentivo, nessa ordem. */
export function raelPostPhrase(index: number): string {
  const categories: RaelPhraseCategory[] = ['meme', 'provocacao', 'incentivo'];
  return raelPhrase(categories[((Math.trunc(index) % 3) + 3) % 3]!, Math.floor(index / 3));
}
