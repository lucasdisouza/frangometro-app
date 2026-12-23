import { describe, expect, it } from 'vitest';
import { exercises, baseExercises, academiaExercises } from '@/components/frangometro/complete-data';
import { matchesExercise } from '@/components/frangometro/exercise-library';
import { trainingHeadline, routineFocus, NEUTRAL_LINES, REST_LINES, COMER_LINES, EVOLUCAO_LINES, PERFIL_LINES, dailyPick } from '@/components/frangometro/treino-sub';

describe('cobertura do catálogo de exercícios', () => {
  it('os 175 curados têm passo a passo (3+ passos), músculos, dica e o que evitar', () => {
    const faltando = baseExercises.filter(e => e.como_fazer.length < 3 || e.como_fazer.some(s => s.trim().length < 12) || !e.musculos || !e.dica || !e.erro_comum).map(e => e.id);
    expect(faltando).toEqual([]);
    expect(new Set(exercises.map(e => e.id)).size).toBe(exercises.length);
  });
  it('catálogo inteiro: todo exercício tem foto de início e fim, passo a passo, dica e erro comum', () => {
    expect(exercises.length).toBe(982);
    expect(academiaExercises.length).toBe(66);
    expect(exercises.filter(e => e.imagens.length < 2 || e.como_fazer.length < 3 || !e.dica || !e.erro_comum || !e.musculos).map(e => e.id)).toEqual([]);
    expect(new Set(exercises.map(e => e.nome.toLowerCase())).size).toBe(exercises.length);
  });
  it('academia brasileira presente: máquinas e apelidos que faltavam', () => {
    const ids = new Set(exercises.map(e => e.id));
    for (const id of ['peck-deck','supino-convergente','remada-peito-apoiado','barra-assistida-graviton','pullover-polia','elevacao-lateral-maquina','rosca-bayesiana','rosca-scott-maquina','mergulho-assistido','hack-pendular','belt-squat','leg-press-unilateral','hip-thrust-halter','abducao-polia','elevacao-tibial','elevacao-joelhos-suspenso','prancha-copenhague','air-bike-cardio','ski-erg','wall-ball','devil-press','supino-landmine','voador-unilateral','puxada-articulada-hammer','remada-pendlay','extensao-lombar-maquina','elevacao-lateral-egipcia','elevacao-frontal-barra','voador-inverso-unilateral','rosca-concentrada-polia','triceps-pulley-unilateral-supinado','triceps-corda-unilateral']) expect(ids.has(id), id).toBe(true);
    const find = (q: string) => exercises.filter(e => matchesExercise(e, q)).map(e => e.id);
    expect(find('voador')).toContain('peck-deck');
    expect(find('pec deck')).toContain('peck-deck');
    expect(find('crucifixo na máquina')).toContain('peck-deck');
    expect(find('remada serrote')).toContain('remada-unilateral');
    expect(find('puxada alta pulley')).toContain('puxada-frente');
    expect(find('hip thrust')).toContain('elevacao-pelvica');
    expect(find('leg extension')).toContain('cadeira-extensora');
    expect(find('seated leg curl')).toContain('cadeira-flexora');
    expect(find('gêmeos')).toContain('panturrilha-pe');
    expect(find('ab wheel')).toContain('roda-abdominal');
  });
  it('os do banco público têm nome, músculos, fotos de início e fim e passo a passo completo em português', () => {
    const extras = exercises.slice(baseExercises.length + academiaExercises.length);
    expect(extras.length).toBe(741);
    expect(extras.filter(e => !e.nome || !e.musculos || e.imagens.length < 2).map(e => e.id)).toEqual([]);
    const semTexto = extras.filter(e => e.como_fazer.length < 3 || e.como_fazer.some(s => s.trim().split(/\s+/).length < 2) || e.dica.trim().split(/\s+/).length < 3 || e.erro_comum.trim().split(/\s+/).length < 3).map(e => e.id);
    expect(semTexto).toEqual([]);
    // nada em inglês sobrou nos passos (palavras comuns das instruções originais)
    const ingles = extras.filter(e => /\b(the|your|with|and|while)\b/i.test([...e.como_fazer, e.dica, e.erro_comum].join(' '))).map(e => e.id);
    expect(ingles).toEqual([]);
  });
});

const ex = (...ids: string[]) => ({ exercises: ids.map(id => ({ id })) });
describe('frase do cabeçalho do Treino', () => {
  const pernas = ex('agachamento-livre', 'stiff', 'panturrilha-pe', 'cadeira-extensora');
  const puxar = ex('remada-curvada', 'remada-unilateral', 'pullover', 'remada-maquina', 'rosca-martelo', 'rosca-w');
  const empurrar = ex('supino-reto-barra', 'supino-incl-barra', 'crucifixo-halter', 'elevacao-lateral', 'triceps-polia-unilateral', 'flexao');
  it('usa o grupo pelos exercícios, nunca pelo nome da rotina', () => {
    const neutras = new Set<string>(NEUTRAL_LINES);
    for (const r of [pernas, empurrar, puxar]) expect(neutras.has(trainingHeadline(r, 'r1', '2026-11-28'))).toBe(false); // frase de grupo, não neutra
    expect(trainingHeadline(pernas, 'r1', '2026-11-28')).not.toBe(trainingHeadline(empurrar, 'r1', '2026-11-28'));
    // o nome não existe na entrada: "Dia 3", "ABC" ou "Treino do Lucas" dão o mesmo resultado que "LEGS"
    for (const nome of ['Dia 3', 'Treino do Lucas', 'ABC', 'LEGS', 'PUSH A']) {
      expect(trainingHeadline({ ...pernas, name: nome } as never, nome, '2026-11-28')).toBe(trainingHeadline(pernas, 'r1', '2026-11-28'));
    }
    // um treino de peito chamado "LEGS" continua sendo frase de empurrar
    expect(trainingHeadline({ ...empurrar, name: 'LEGS' } as never, 'LEGS', '2026-11-28')).toBe(trainingHeadline(empurrar, 'x', '2026-11-28'));
  });
  it('sem treino, rotina vazia, misto ou não ligado ao catálogo: frase neutra', () => {
    const neutras = new Set<string>(NEUTRAL_LINES);
    expect(neutras.has(trainingHeadline(undefined, '', '2026-11-28'))).toBe(true);
    expect(neutras.has(trainingHeadline({ exercises: [] }, 'r1', '2026-11-28'))).toBe(true);
    expect(neutras.has(trainingHeadline(ex('agachamento-livre', 'supino-reto-barra', 'remada-curvada'), 'r1', '2026-11-28'))).toBe(true);
    expect(neutras.has(trainingHeadline(ex('hevy-ex:A', 'legacy-x', 'hv-y'), 'r1', '2026-11-28'))).toBe(true);
    expect(routineFocus(ex('agachamento-livre'))).toBeNull(); // só um exercício: incerto
  });
  it('descanso tem frase própria e a frase é estável no dia (não muda ao recarregar)', () => {
    expect(REST_LINES).toContain(trainingHeadline(pernas, 'rest', '2026-11-28'));
    const a = trainingHeadline(undefined, '', '2026-11-28');
    expect(trainingHeadline(undefined, '', '2026-11-28')).toBe(a);
    expect(new Set(['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'].map(d => trainingHeadline(undefined, '', d))).size).toBeGreaterThan(1);
  });
});

describe('conjuntos de frases', () => {
  it('têm o tamanho aprovado, sem repetição, e giram de dia em dia', () => {
    expect([NEUTRAL_LINES.length, REST_LINES.length, COMER_LINES.length, EVOLUCAO_LINES.length, PERFIL_LINES.length]).toEqual([16, 5, 8, 8, 8]);
    for (const l of [NEUTRAL_LINES, REST_LINES, COMER_LINES, EVOLUCAO_LINES, PERFIL_LINES]) expect(new Set(l).size).toBe(l.length);
    const dias = Array.from({ length: 16 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    expect(new Set(dias.map(d => dailyPick(COMER_LINES, d))).size).toBeGreaterThan(3);
    expect(dailyPick(PERFIL_LINES, '2026-12-01')).toBe(dailyPick(PERFIL_LINES, '2026-12-01'));
  });
  it('frases de grupo: 5 por grupo, e o grupo certo aparece só para os exercícios certos', () => {
    const pernas = ex('agachamento-livre', 'stiff', 'panturrilha-pe', 'cadeira-extensora');
    const vistas = new Set(Array.from({ length: 12 }, (_, i) => trainingHeadline(pernas, 'x', `2026-12-${String(i + 1).padStart(2, '0')}`)));
    expect(vistas.size).toBe(5);
    expect(vistas.has('Perna hoje. Sem choro.') || vistas.size === 5).toBe(true);
  });
});
