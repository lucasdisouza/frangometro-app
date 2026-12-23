// Treinos prontos: modelos clássicos montados só com exercícios do catálogo curado.
// Escolher um modelo cria rotinas novas; nada que a pessoa já tem é alterado.
import type { Routine, WorkoutExercise } from './complete-data';

/** [id do exercício, séries, reps mín., reps máx., descanso em segundos] */
type Item = [string, number, number, number, number];
type Dia = { nome: string; itens: Item[] };
export type ModeloTreino = { id: string; nome: string; para: string; frequencia: string; dias: Dia[] };

export const modelosTreino: ModeloTreino[] = [
 { id: 'iniciante', nome: 'Iniciante · corpo inteiro', para: 'Quem está começando ou voltando a treinar.', frequencia: '2 ou 3 vezes por semana, com um dia de descanso entre os treinos', dias: [
  { nome: 'Corpo inteiro', itens: [['leg-press-45', 3, 10, 12, 90], ['supino-maquina', 3, 10, 12, 90], ['puxada-frente', 3, 10, 12, 90], ['desenvolvimento-maquina', 2, 10, 12, 75], ['cadeira-flexora', 2, 10, 12, 75], ['remada-baixa', 2, 10, 12, 75], ['abdominal-supra', 3, 12, 15, 45]] },
 ] },
 { id: 'abc', nome: 'ABC', para: 'Quem já treina e quer dividir por grupos.', frequencia: '3 dias seguidos e descanso, ou A, B e C ao longo da semana', dias: [
  { nome: 'A · Peito, ombro e tríceps', itens: [['supino-reto-barra', 4, 6, 10, 120], ['supino-incl-halter', 3, 8, 12, 90], ['crucifixo-halter', 3, 10, 12, 75], ['desenvolvimento-halter', 3, 8, 12, 90], ['elevacao-lateral', 3, 12, 15, 60], ['triceps-corda', 3, 10, 12, 60], ['triceps-frances', 3, 10, 12, 60]] },
  { nome: 'B · Costas e bíceps', itens: [['puxada-frente', 4, 8, 12, 90], ['remada-curvada', 4, 6, 10, 120], ['remada-unilateral', 3, 8, 12, 75], ['face-pull', 3, 12, 15, 60], ['rosca-direta', 3, 8, 12, 60], ['rosca-martelo', 3, 10, 12, 60]] },
  { nome: 'C · Pernas', itens: [['agachamento-livre', 4, 6, 10, 150], ['leg-press-45', 3, 10, 12, 120], ['terra-romeno', 3, 8, 10, 120], ['cadeira-extensora', 3, 12, 15, 60], ['mesa-flexora', 3, 10, 12, 60], ['panturrilha-pe', 4, 12, 15, 45]] },
 ] },
 { id: 'superior-inferior', nome: 'Superior e inferior', para: 'Quem treina 4 vezes por semana.', frequencia: 'Superior, inferior, descanso, superior, inferior', dias: [
  { nome: 'Superior A', itens: [['supino-reto-barra', 4, 6, 8, 150], ['remada-curvada', 4, 6, 8, 150], ['desenvolvimento-halter', 3, 8, 10, 90], ['puxada-frente', 3, 8, 12, 90], ['rosca-direta', 2, 10, 12, 60], ['triceps-pulley', 2, 10, 12, 60]] },
  { nome: 'Inferior A', itens: [['agachamento-livre', 4, 6, 8, 150], ['terra-romeno', 3, 8, 10, 120], ['leg-press-45', 3, 10, 12, 90], ['mesa-flexora', 3, 10, 12, 60], ['panturrilha-pe', 4, 10, 15, 45], ['abdominal-polia', 3, 12, 15, 45]] },
  { nome: 'Superior B', itens: [['supino-incl-halter', 4, 8, 10, 120], ['barra-fixa', 3, 6, 10, 120], ['remada-baixa', 3, 10, 12, 90], ['elevacao-lateral', 3, 12, 15, 60], ['rosca-alternada', 2, 10, 12, 60], ['triceps-corda', 2, 10, 12, 60]] },
  { nome: 'Inferior B', itens: [['levantamento-terra', 3, 5, 6, 180], ['bulgaro', 3, 8, 10, 90], ['elevacao-pelvica', 3, 8, 12, 90], ['cadeira-extensora', 3, 12, 15, 60], ['panturrilha-sentado', 3, 12, 15, 45], ['abdominal-infra', 3, 12, 15, 45]] },
 ] },
 { id: 'push-pull-legs', nome: 'Empurrar, puxar e pernas', para: 'Quem treina de 3 a 6 vezes por semana.', frequencia: 'Na ordem, repetindo o ciclo; descanso quando precisar', dias: [
  { nome: 'Empurrar · peito, ombro, tríceps', itens: [['supino-reto-halter', 4, 8, 10, 120], ['desenvolvimento-barra', 3, 6, 10, 120], ['crossover', 3, 12, 15, 60], ['elevacao-lateral-polia', 3, 12, 15, 60], ['paralelas', 3, 8, 12, 90], ['triceps-testa', 3, 10, 12, 60]] },
  { nome: 'Puxar · costas, bíceps', itens: [['levantamento-terra', 3, 5, 6, 180], ['barra-fixa', 3, 6, 10, 120], ['remada-cavalinho', 3, 8, 10, 90], ['crucifixo-inverso', 3, 12, 15, 60], ['rosca-w', 3, 8, 12, 60], ['rosca-concentrada', 2, 10, 12, 60]] },
  { nome: 'Pernas', itens: [['agachamento-frontal', 4, 6, 8, 150], ['stiff', 3, 8, 10, 120], ['hack', 3, 10, 12, 90], ['cadeira-flexora', 3, 10, 12, 60], ['abducao', 3, 12, 15, 60], ['panturrilha-leg', 4, 12, 15, 45]] },
 ] },
 { id: 'em-casa', nome: 'Em casa · sem aparelho', para: 'Treinar em casa, no hotel ou na praça, só com o corpo.', frequencia: '3 vezes por semana, em dias alternados', dias: [
  { nome: 'Casa A', itens: [['agachamento-livre-pc', 4, 15, 20, 60], ['flexao', 4, 8, 15, 60], ['ponte-gluteo', 3, 15, 20, 45], ['remada-invertida', 3, 8, 12, 60], ['mergulho-banco', 3, 10, 15, 60], ['abdominal-supra', 3, 15, 20, 45]] },
  { nome: 'Casa B', itens: [['agachamento-salto', 3, 10, 12, 60], ['flexao-diamante', 3, 6, 12, 60], ['hip-thrust-unilateral', 3, 10, 12, 45], ['pike-pushup', 3, 6, 10, 60], ['panturrilha-unilateral', 3, 12, 15, 45], ['abdominal-infra', 3, 12, 15, 45]] },
 ] },
];

/** Dias de um modelo viram rotinas novas, com séries vazias para a pessoa preencher as cargas. */
export function rotinasDoModelo(modelo: ModeloTreino, novoId: () => string): Routine[] {
 const varios = modelo.dias.length > 1;
 return modelo.dias.map(dia => ({
  id: novoId(),
  name: varios ? `${modelo.nome} · ${dia.nome}` : modelo.nome,
  exercises: dia.itens.map(([id, series, min, max, rest]): WorkoutExercise => ({ id, rest, min, max, note: '', sets: Array.from({ length: series }, () => ({ kg: 0, reps: min, done: false, type: '' as const, rpe: 8 })) })),
 }));
}
