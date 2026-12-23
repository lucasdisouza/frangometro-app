import { exercises } from './complete-data';

// Frase do cabeçalho da aba Treino. Nunca depende do NOME da rotina: só dos exercícios dela ligados ao catálogo.
export const NEUTRAL_LINES = ['Bora ver o que o plano pede hoje.', 'Um treino de cada vez.', 'Constância bate pressa.', 'Aquece, respira e vai.', 'O ninho confia em você.', 'Hoje o objetivo é aparecer.', 'Sem drama, só presença.', 'A granja abriu mais cedo pra você.', 'O sofá entendeu o recado. Eu não.', 'Pintinho que aparece vira galo.', 'Pequeno passo conta, sim.', 'O relógio tá do seu lado hoje.', 'Cocoricó de ânimo, pode ser baixinho.', 'Nem todo dia é recorde. Todo dia é dia.', 'Eu aqui torcendo, você aí fazendo.', 'Respira fundo e confia no processo.'] as const;
export const REST_LINES = ['Descanso também é treino.', 'Hoje o músculo trabalha em silêncio.', 'Descanso merecido. O ninho cuida.', 'Recuperar é parte do plano.', 'Hoje a série é de respirar.'] as const;
export const REST_LINE = REST_LINES[0];
export const COMER_LINES = ['Sem mentir pro Rael, hein?', 'Anota aí, que eu não esqueço.', 'Prato bonito, registro honesto.', 'Comida boa é comida registrada.', 'Eu não julgo. Só anoto.', 'Café, almoço, lanche: tudo tem lugar aqui.', 'O diário alimentar agradece.', 'Come e me conta.'] as const;
export const EVOLUCAO_LINES = ['De pintinho a galo!', 'Os números estão aqui, sem pressa.', 'Gráfico é só retrato. Você é o filme.', 'Devagar, mas aparecendo.', 'Cada ponto aqui é um dia que você cumpriu.', 'Hoje o espelho é o gráfico.', 'Evoluir é repetir sem desistir.', 'Olha só o caminho que já rolou.'] as const;
export const PERFIL_LINES = ['Sua conta e suas metas.', 'Seu cantinho do ninho.', 'Ajusta o que precisar, eu me adapto.', 'Tudo seu, tudo configurável.', 'Meta é rascunho: pode mudar.', 'Aqui mora o que é só seu.', 'Cuidado com a conta, o ninho é privado.', 'Ajustes finos pro frango certo.'] as const;

/** Uma frase por dia: estável ao recarregar e diferente no dia seguinte. */
export function dailyPick<T extends string>(list: readonly T[], date: string, salt = 0): T {
  const seed = [...date].reduce((n, ch) => n + ch.charCodeAt(0), 0) + salt;
  return list[seed % list.length]!;
}

type Bucket = 'perna' | 'puxar' | 'empurrar';
const BUCKET: Record<string, Bucket> = {
  Quadríceps: 'perna', Posteriores: 'perna', Glúteos: 'perna', Panturrilha: 'perna',
  Costas: 'puxar', Bíceps: 'puxar',
  Peito: 'empurrar', Ombros: 'empurrar', Tríceps: 'empurrar',
};
const LINES: Record<Bucket, readonly string[]> = {
  perna: ['Perna hoje. Sem choro.', 'Dia de perna: o chão agradece o respeito.', 'Hoje as pernas votam. Eu voto sim.', 'Escada amanhã vai ser uma aventura. Vale a pena.', 'Perna firme, ninho firme.'],
  puxar: ['Dia de puxar. Costas e braço na granja.', 'Hoje é puxar, e a gravidade que se cuide.', 'Costas fortes, postura de galo.', 'Bíceps pediu atenção. Eu atendi.', 'Puxa que a manhã é sua.'],
  empurrar: ['Dia de empurrar. Peito pra frente.', 'Empurra o dia pra frente, e o peso junto.', 'Peito, ombro e tríceps na pista.', 'Hoje a gente empurra. Com educação.', 'Peito aberto, crista erguida.'],
};

const byId = new Map(exercises.map(e => [e.id, e.grupo_muscular]));

/** Grupo claro do treino (ou null quando é misto, vazio ou os exercícios não estão ligados ao catálogo). */
export function routineFocus(routine: { exercises: { id: string }[] } | undefined): Bucket | null {
  const list = routine?.exercises ?? [];
  if (!list.length) return null;
  const buckets = list.map(e => BUCKET[byId.get(e.id) ?? '']).filter((b): b is Bucket => !!b);
  if (buckets.length < 2 || buckets.length < list.length * 0.7) return null; // inferência incerta
  const count = new Map<Bucket, number>();
  buckets.forEach(b => count.set(b, (count.get(b) ?? 0) + 1));
  const [top, n] = [...count.entries()].sort((a, b) => b[1] - a[1])[0]!;
  return n / buckets.length >= 0.75 ? top : null;
}

/** Frase estável durante o dia (não muda ao recarregar) e que muda de um dia para o outro. */
export function trainingHeadline(routine: { exercises: { id: string }[] } | undefined, plannedId: string, date: string): string {
  if (plannedId === 'rest') return dailyPick(REST_LINES, date);
  const focus = routineFocus(routine);
  if (focus) return dailyPick(LINES[focus], date);
  return dailyPick(NEUTRAL_LINES, date);
}
