import voiceBank from '@/data/banco-de-voz-rael.json';
import type { suppliedRaelImages } from './rael-images';

export type ImageKey = keyof typeof suppliedRaelImages;
export type Scene = { lines: string[]; images: ImageKey[] };
export type SceneId =
  | 'madrugada' | 'manha' | 'tarde' | 'noite' | 'segunda' | 'sexta' | 'sabado' | 'domingo'
  | 'cafe_pendente' | 'agua_baixa' | 'agua_ok' | 'agua_reg' | 'refeicao' | 'proteina' | 'passou' | 'meta'
  | 'treino_pendente' | 'treino_feito' | 'descanso' | 'peso' | 'sequencia' | 'sumico' | 'volta'
  | 'tela_vazia' | 'cardio' | 'recorde';

/** Termos que o Rael nunca usa (corpo, culpa, vergonha). */
export const forbidden = /(gord|magr|shape|barriga|campe[ãa]o|senten[çc]a|tribunal|diagn[óo]stico|julga|d[áa] nota)/i;

const bankKey: Partial<Record<SceneId, string[]>> = {
  manha: ['manha'], tarde: ['tarde'], noite: ['noite'], sabado: ['sabado'], domingo: ['domingo'],
  agua_baixa: ['agua'], refeicao: ['refeicao'], proteina: ['proteina'], passou: ['passou'],
  meta: ['meta'], treino_pendente: ['cobranca_treino'], treino_feito: ['treino_feito', 'perna_feita'],
  descanso: ['descanso', 'folga'], peso: ['peso_registrado', 'peso_igual'], sequencia: ['sequencia'],
  sumico: ['pulou'], volta: ['volta'], tela_vazia: ['tela_vazia'],
};
const fromBank = (id: SceneId): string[] =>
  (bankKey[id] ?? []).flatMap((k) => (voiceBank.situacoes as Record<string, { frases: string[] }>)[k]?.frases ?? []);

const own: Record<SceneId, Scene> = {
  madrugada: {
    images: ['dormindo', 'cansado', 'alongando', 'olhando-de-lado'],
    lines: [
      'Madrugada. Meu boné está de pijama e a crista também.',
      'Se você está acordado agora, o sofá e eu fingimos que não vimos.',
      'Esse horário é de travesseiro. Mas eu fiscalizo qualquer jeito.',
      'Insônia ou plantão? Seja qual for, água e um registro leve resolvem o essencial.',
      'O galinheiro dorme. Eu só pisco de olho aberto.',
      'Hora de ninar o pintinho. Amanhã a gente retoma o roteiro.',
      'O boné virou travesseiro. Respeita.',
      'Cansaço também é dado. Anota e depois cama.',
    ],
  },
  manha: {
    images: ['acenando', 'alongando', 'maos-na-cintura', 'comemorando', 'olhando-de-lado', 'bebendo-agua'],
    lines: [
      'Bom dia. A crista acordou torta de novo, mas funcional.',
      'Manhã. O café já abriu o expediente e eu abri o app.',
      'Primeiro copo de água do dia: o desafio mais fácil do mundo.',
      'O sofá tentou me segurar. Escapei. E você?',
      'Dia novo, plano novo, mesma preguiça de sempre. Bora negociar com ela.',
      'Acordou? Então já ganhou o aquecimento.',
      'Meu boné virou pra trás às 6h. O resto de mim ainda está chegando.',
      'Cantei antes do sol e o galinheiro reclamou. Faz parte.',
      'Manhã é só uma tarde com mais ansiedade. Respira e começa pelo copo.',
    ],
  },
  tarde: {
    images: ['maos-na-cintura', 'olhando-de-lado', 'pensativo', 'provocando', 'bebendo-agua', 'no-celular'],
    lines: [
      'Tarde. O almoço já virou memória e a soneca já virou plano.',
      'Bateu aquela preguiça das três? Ela é pontual. Água primeiro.',
      'Metade do dia foi. A outra metade ainda aceita boas decisões.',
      'Meu boné está no modo reunião: ouve tudo, resolve nada.',
      'Que tal um registro rápido antes que a tarde escorra?',
      'O sofá abriu promoção de tarde livre. Recusei. Pensa comigo.',
      'Café de tarde conta como ritual, não como refeição. Anota se quiser.',
      'Passou do meio-dia, a crista está firme. E a garrafinha?',
    ],
  },
  noite: {
    images: ['dormindo', 'alongando', 'olhando-de-lado', 'pensativo', 'cansado', 'na-balanca'],
    lines: [
      'Noite. O dia foi o que foi, e já está de bom tamanho.',
      'Cama cedo é o suplemento mais barato que existe.',
      'Fechando o dia: um registro e a crista pode descansar.',
      'O sofá agora tem direito a hora extra. Só hoje.',
      'Amanhã o boné volta pra trás. Hoje ele descansa.',
      'Dia encerrado. Quem registrou, registrou. Quem não, a gente retoma amanhã sem drama.',
      'Meu estoque de piada acabou às 21h. Só sobra carinho.',
      'Se deu pra ser humano hoje, já valeu a jornada.',
    ],
  },
  segunda: {
    images: ['cansado', 'olhando-de-lado', 'preocupado', 'maos-na-cintura', 'alongando'],
    lines: [
      'Segunda-feira. Ela ligou e eu deixei tocar.',
      'Começo de semana: o planejamento é lindo, a execução é negociável.',
      'Segunda é a sexta que não fez faculdade. Mas a gente aprende com ela.',
      'Primeiro passo da semana: um copo de água. O resto a gente vai tirando.',
      'Semana nova, crista nova. Mesma torta, mas nova.',
      'Segunda não precisa ser épica. Precisa ser feita.',
      'Meu boné já pediu demissão da segunda e voltou. Faz parte.',
      'Vamos de pouquinho, mas vamos. Ritmo é o que fica.',
    ],
  },
  sexta: {
    images: ['comemorando', 'acenando', 'provocando', 'maos-na-cintura', 'biceps'],
    lines: [
      'Sexta! O galinheiro já está de chinelo.',
      'Sextou, mas a garrafinha continua trabalhando.',
      'Fecha a semana com um registro e libera o fim de semana com tranquilidade.',
      'A semana quase acabou. O sofá tá afiando o discurso.',
      'Sexta: o dia em que todo mundo é planejado por uns cinco minutos.',
      'Meu boné está virado para o fim de semana. A crista segue torta, como manda o figurino.',
      'Sexta tem direito a comemorar. Com água, de preferência. Cerveja é com você.',
      'Deu pra chegar até aqui. Isso já é treino de resistência.',
    ],
  },
  sabado: {
    images: ['provocando', 'comemorando', 'correndo', 'maos-na-cintura', 'olhando-de-lado'],
    lines: [
      'Sábado. O galinheiro está em festa e o plano está de plantão.',
      'Fim de semana não tem dia de folga do registro, só de formato.',
      'Churrasco é liberado. O registro leva dez segundos.',
      'Hoje o sofá tem hora marcada. Mas a rua também.',
      'Sábado é bom para treino sem pressa ou preguiça sem pressa. Os dois valem.',
      'Alguém falou em pagode? O boné está pronto, a crista também.',
      'Sábado de manhã: o horário do treino mais bonito, e o mais difícil de acordar.',
      'Quem registra no sábado já ganhou o domingo.',
    ],
  },
  domingo: {
    images: ['alongando', 'dormindo', 'pensativo', 'comendo', 'cansado'],
    lines: [
      'Domingo: dia de marmita, não de remorso antecipado.',
      'Preparar a comida da semana agora poupa a sua segunda-feira.',
      'Domingo à noite a segunda já cutuca. Ignora com elegância.',
      'O sofá e eu temos uma reunião. A pauta é nada.',
      'Dia de descansar sem fazer cara de culpado. Isso é parte do plano.',
      'Domingo tem cheiro de almoço demorado. Registra no capricho depois.',
      'Domingo é o único dia em que o galo canta mais tarde. Respeito.',
      'Semana que vem é outro assunto. Hoje o assunto é ser inteiro.',
    ],
  },
  cafe_pendente: {
    images: ['bebendo-agua', 'comendo', 'olhando-de-lado', 'no-celular'],
    lines: [
      'Nada de café da manhã anotado. O estômago está esperando o comunicado oficial.',
      'Já comeu alguma coisa? Registro rápido, dez segundos.',
      'Café da manhã faltando no diário. Se não comeu, tudo bem, é só dizer.',
      'O prato está de braços cruzados. Ele quer ser registrado.',
      'A manhã passou e o diário continua branquinho. Um cafezinho conta.',
      'Primeira refeição ainda não apareceu por aqui. Fica a dica.',
      'Pão, ovo, fruta, o que for: o app aceita tudo e não julga.',
      'Café preto sem registrar é só mistério. Anota.',
    ],
  },
  agua_baixa: {
    images: ['bebendo-agua', 'provocando', 'surpreso', 'olhando-de-lado', 'no-celular'],
    lines: [
      'A garrafinha tá com cara de abandono. Um golinho resolve.',
      'Copo vazio é só um enfeite caro. Que tal enchê-lo?',
      'Água: o único item da lista que ninguém contesta e quase todo mundo esquece.',
      'Meu boné já bebeu três copos. A crista só observa.',
      'Quando foi o último copo? Se não lembra, é hora.',
      'A garrafa me contou que está com saudade de trabalhar.',
      'Hidratação é a dica mais chata e mais certeira. Desculpa, mas é verdade.',
      'Se o café for sua única bebida hoje, eu só respiro fundo e te ofereço um copo.',
    ],
  },
  agua_reg: {
    images: ['bebendo-agua', 'acolhendo', 'maos-na-cintura', 'comemorando'],
    lines: [
      'Água anotada. A garrafa pediu reconhecimento de firma.',
      'O copo voltou a exercer a profissão.',
      'Mais um copo pro placar. O café perdeu a exclusividade.',
      'Glub. Anotado.',
      'A garrafa saiu do modo objeto decorativo.',
      'Hidratação: o único drama que aceito é gelo acabando.',
      'Água entrou. O boné ficou orgulhoso, mas não vai falar nada.',
      'O copo estava com saudade de ser útil.',
    ],
  },
  agua_ok: {
    images: ['bebendo-agua', 'comemorando', 'biceps', 'acolhendo'],
    lines: [
      'Meta de água batida. A garrafa pediu reconhecimento de firma.',
      'O copo cumpriu o expediente. Hoje ele merece folga.',
      'Hidratação em dia. O galinheiro agradece, o rim também.',
      'Água: feito. Foi tão fácil que eu quase suspeito.',
      'Garrafinha vazia é o sinal de dever cumprido. Parabéns, com orgulho discreto.',
      'A meta de água fechou. Agora é só manter a rotina e a pose.',
      'Água na conta, banheiro na rota. Aceita o pacote completo.',
    ],
  },
  refeicao: {
    images: ['comendo', 'acolhendo', 'comemorando', 'olhando-de-lado', 'maos-na-cintura'],
    lines: [
      'Comida registrada. O primo frango aprova de longe.',
      'Anotou antes de comer? Isso é profissionalismo.',
      'O prato não depõe, só registra.',
      'A geladeira perdeu o argumento.',
      'Mais um prato pro diário. Meu boné aplaude de pé, porque sentado não conta.',
      'Garfo trabalhou, app anotou. Dupla de respeito.',
      'Arroz, feijão e zero reunião de alinhamento.',
      'Comida anotada. Ninguém foi julgado nesse processo.',
    ],
  },
  proteina: {
    images: ['biceps', 'comendo', 'comemorando', 'acolhendo'],
    lines: [
      'Proteína no prato. O músculo agradece em silêncio.',
      'Ovo, frango, iogurte: o trio que não falha.',
      'Proteína em dia. O primo frango fica ofendido, mas segue o jogo.',
      'Meta de proteína feita. Meu boné ergueu uma sobrancelha de respeito.',
      'Proteína fechada. Hoje o músculo tem motivo de sobra.',
      'Se fosse prova, você tinha passado. Mas não é prova, então só comemora.',
    ],
  },
  passou: {
    images: ['acolhendo', 'pensativo', 'surpreso', 'maos-na-cintura'],
    lines: [
      'Passou da meta. Registra, respira e segue. Sem dívida.',
      'Dia de comer mais não precisa de punição. Amanhã é outro prato.',
      'A meta ficou pequena pro dia. Acontece. A vida é maior que a planilha.',
      'Nada de compensação. A gente continua o plano normal amanhã.',
      'O total passou. O mundo continua girando e o app continua te ajudando.',
      'Um dia fora da curva é só um dia. A curva segue ali, paciente.',
    ],
  },
  meta: {
    images: ['comemorando-com-confete', 'comemorando', 'biceps', 'surpreso'],
    lines: [
      'Meta batida. Meu boné tá quase arrepiado.',
      'Fez o que tinha que fazer. Isso é raro, celebra.',
      'Hoje o Frangômetro tá no azul, ou melhor, no amarelo-pastel. Respeito.',
      'Meta do dia fechada. A crista ficou reta por um segundo.',
      'Dia de galo alfa de verdade, sem teatro.',
      'Tudo no lugar. O sofá teve que remarcar o compromisso.',
      'Confete virtual liberado. Não limpa, é digital.',
    ],
  },
  treino_pendente: {
    images: ['provocando', 'olhando-de-lado', 'levantando-halter', 'correndo', 'no-celular'],
    lines: [
      'Treino hoje? O sofá já está com cara de vitória.',
      'Ainda dá tempo. Trinta minutos resolvem a consciência.',
      'O halter está há horas olhando pro teto. Dá um alô pra ele.',
      'Hoje é dia de treino marcado. O sofá fingiu não ouvir.',
      'Dá pra fazer o mínimo: aquecer, uma série, ver como o corpo responde.',
      'A agenda disse treino. Eu só repasso o recado.',
      'Se o plano falhar, o plano B é caminhar. E o plano C é alongar.',
      'Calça de treino é só tecido. Vestir ela é o plano de verdade.',
    ],
  },
  treino_feito: {
    images: ['biceps', 'comemorando', 'levantando-halter', 'cansado', 'alongando', 'comemorando-com-confete'],
    lines: [
      'Treino feito. O sofá perdeu hoje e vai sentir falta.',
      'Anotou a carga? Sem número, o recorde vira lenda.',
      'Suei só de acompanhar. Ficou só entre nós.',
      'O halter pediu férias, mas eu disse que é amanhã.',
      'Treino fechado. Meu boné aplaudiu de pé, porque sentado não conta.',
      'Feito. Sem discurso de posse, só orgulho discreto.',
      'A agenda ganhou uma história melhor.',
      'Hoje o sofá teve que remarcar. Quem manda ser dispensável?',
      'Água, proteína e uma boa noite de sono: a próxima tríade.',
    ],
  },
  descanso: {
    images: ['cansado', 'dormindo', 'alongando', 'acolhendo', 'pensativo'],
    lines: [
      'Descanso não é folga. É a parte do treino que ninguém filma.',
      'Fora da academia o músculo decide se vai crescer ou não.',
      'Dia de descanso: o músculo trabalha, você só aprecia.',
      'Até elevador para. Até halter descansa. Você também.',
      'Folga de verdade: sem culpa nenhuma, só com água e sono.',
      'Descanso planejado é treino. Descanso com culpa é só ruim.',
      'Hoje o plano é deixar o corpo fazer o serviço. Seja bom colega e não atrapalhe.',
    ],
  },
  peso: {
    images: ['na-balanca', 'medindo', 'pensativo', 'olhando-de-lado', 'acolhendo'],
    lines: [
      'Anotou. Número na tela, não no humor.',
      'A balança entregou o dado e saiu de fininho.',
      'Um número. Não uma biografia.',
      'Balança é instrumento, não tribunal.',
      'A gravidade fez o relatório dela. Só isso.',
      'Dado registrado. O resto é o que você faz com ele.',
      'Peso é uma peça do quebra-cabeça, não o quadro inteiro.',
    ],
  },
  sequencia: {
    images: ['comemorando-com-confete', 'comemorando', 'biceps', 'surpreso'],
    lines: [
      'Dias seguidos de registro. Meu boné já pediu confete.',
      'Sequência bonita. Não quebra ela agora, vai.',
      'Dias seguidos é o único atalho que existe.',
      'A sequência tá crescendo mais que a minha crista.',
      'Constância é o treino que ninguém posta e todo mundo precisa.',
      'O hábito virou rotina. A rotina virou identidade. O boné virou pra trás.',
    ],
  },
  sumico: {
    images: ['acenando', 'olhando-de-lado', 'preocupado', 'acolhendo', 'no-celular'],
    lines: [
      'Sumiu por uns dias, mas o boné ficou de plantão.',
      'O sofá disse que você estava de folga. Eu só ouvi.',
      'Dias sem registrar? Acontece. O app não guardou rancor.',
      'Sem pressa e sem discurso: um registro hoje já recomeça a conta.',
      'A vida apertou, tudo bem. A planilha espera, eu também.',
      'Oi sumido. A garrafinha deu a mesma notícia que o sofá: saudade.',
      'Um dia perdido não é semana perdida. Volta sem discurso.',
    ],
  },
  volta: {
    images: ['acenando', 'comemorando', 'acolhendo', 'surpreso'],
    lines: [
      'Voltou. Isso é o que importa, não o tempo fora.',
      'Bem-vindo de volta. O app não guardou rancor.',
      'Que bom te ver de novo. A crista até se ajeitou.',
      'Olha quem apareceu. Meu boné já estava pronto para o retorno.',
      'Retomar é mais difícil que começar. Parabéns pela parte difícil.',
    ],
  },
  tela_vazia: {
    images: ['pensativo', 'no-celular', 'olhando-de-lado', 'acenando', 'bebendo-agua'],
    lines: [
      'Nada registrado hoje. Um copo de água quebra o gelo.',
      'Tela limpa é dia em branco, não dia perdido.',
      'O diário está vazio mas disponível. Que tal um primeiro registro?',
      'Comece pelo mais simples: um copo, uma foto da refeição, um humor.',
      'A crista tá esperando um motivo pra se mexer. Dá um.',
      'Meu boné não precisa de memória: é só você registrar que eu lembro.',
    ],
  },
  cardio: {
    images: ['correndo', 'comemorando', 'cansado', 'alongando'],
    lines: [
      'Cardio feito. O Strava vai ficar sabendo.',
      'Correu? Então a crista balançou ao vento.',
      'Quilômetros são só números, mas esses valeram.',
      'Meu boné nunca saiu do lugar com tanta dignidade.',
      'Hoje o coração malhou também. É treino pra um órgão só.',
      'Caminhada conta. Corrida conta. Subir escada correndo do ônibus também.',
    ],
  },
  recorde: {
    images: ['surpreso', 'comemorando-com-confete', 'biceps', 'comemorando'],
    lines: [
      'Isso é recorde? Meu boné caiu da cabeça.',
      'Carga nova na ficha. O halter ficou impressionado.',
      'Recorde pessoal. O sofá abriu um processo contra mim.',
      'Quem diria. Eu mesmo não apostei, mas torci.',
      'Não é todo dia que o número sobe. Hoje subiu.',
    ],
  },
};

/** Cenários finais: frases próprias + frases aprovadas do banco de voz, sem termos proibidos. */
export const scenes: Record<SceneId, Scene> = Object.fromEntries(
  (Object.keys(own) as SceneId[]).map((id) => {
    const lines = [...new Set([...own[id].lines, ...fromBank(id)])].filter((l) => !forbidden.test(l));
    return [id, { lines, images: own[id].images }];
  }),
) as Record<SceneId, Scene>;

export type SceneContext = {
  hr: number; dow: number; temComida: boolean; aguaOk: boolean; water: number; treinou: boolean;
  estourou: boolean; hasRoutines: boolean; proteinaOk: boolean; streak: number; daysAway: number; hasPlanToday: boolean;
  cardioHoje: boolean;
};

/** Cenários elegíveis agora, do mais específico ao mais geral. */
export function eligibleScenes(c: SceneContext): SceneId[] {
  const out: SceneId[] = [];
  if (c.daysAway >= 3) out.push('sumico');
  if (c.streak === 3 || c.streak === 7 || c.streak === 10 || c.streak === 30) out.push('sequencia');
  if (c.cardioHoje) out.push('cardio');
  if (c.treinou) out.push('treino_feito');
  if (c.proteinaOk && c.temComida && !c.estourou) out.push('proteina');
  if (c.aguaOk) out.push('agua_ok');
  if (c.estourou) out.push('passou');
  if (c.hr >= 5 && c.hr < 11 && !c.temComida) out.push('cafe_pendente');
  if (c.hr >= 10 && c.hr < 21 && !c.aguaOk) out.push('agua_baixa');
  if (c.hr >= 17 && !c.treinou && c.hasPlanToday) out.push('treino_pendente');
  if (!c.treinou && c.hasRoutines && !c.hasPlanToday && c.hr >= 8) out.push('descanso');
  if (!c.temComida && !c.water && !c.treinou && c.hr >= 9) out.push('tela_vazia');
  if (c.temComida) out.push('refeicao');
  if (c.hr < 5) out.push('madrugada');
  else if (c.dow === 1 && c.hr < 12) out.push('segunda');
  else if (c.dow === 5 && c.hr >= 12) out.push('sexta');
  if (c.dow === 6) out.push('sabado');
  if (c.dow === 0) out.push('domingo');
  out.push(c.hr < 5 ? 'madrugada' : c.hr < 12 ? 'manha' : c.hr < 18 ? 'tarde' : 'noite');
  return [...new Set(out)];
}

export type SceneMoment = { scene: SceneId; line: string; image: ImageKey };
/** Sorteia cenário, fala e imagem sem repetir o que acabou de aparecer. */
export function drawMoment(
  ctx: SceneContext,
  h: { lines: readonly string[]; images: readonly string[]; scenes: readonly string[] },
  pick: <T>(pool: readonly T[], recent: readonly T[]) => T,
): SceneMoment {
  const candidates = eligibleScenes(ctx);
  const scene = pick(candidates, h.scenes as readonly SceneId[]);
  const s = scenes[scene];
  return { scene, line: pick(s.lines, h.lines), image: pick(s.images, h.images as readonly ImageKey[]) };
}
