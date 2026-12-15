import { describe, expect, it } from 'vitest';
import { emptyDraft, initialNumbers, knownName, mergeBase, normalizeDraft, normalizeExtras, numberProblem, registroInitialMode, skipOutcome, visibleFlow } from '../components/frangometro/onboarding-draft-rules';
import { emptyBase } from '../components/frangometro/personal-target-rules';

describe('rascunho retomável do onboarding', () => {
  it('não pede nome nem IA de novo quando já existem', () => {
    const flow = visibleFlow({ hasName: true, hasAiKey: true });
    expect(flow).not.toContain('nome');
    expect(flow).not.toContain('ia');
    expect(flow).toHaveLength(19);
    expect(visibleFlow({ hasName: false, hasAiKey: false })).toHaveLength(21);
  });
  it('normaliza rascunho guardado e descarta lixo', () => {
    expect(normalizeDraft(null)).toBeNull();
    const d = normalizeDraft({ screen: 'peso', name: 'Ana', objective: 'Perder', formula: 'x', numbers: { weight: '80,5' }, mvals: { 'Braço:Direito': '32', ruim: 3 }, extras: { motivos: ['Quero comer melhor', 'inventado'], registro: 'Tirando foto com IA', fds: 'Sim' }, metasConfirmed: false });
    expect(d?.screen).toBe('peso');
    expect(d?.objective).toBe('Perder');
    expect(d?.formula).toBe('');
    expect(d?.numbers.weight).toBe('80,5');
    expect(d?.mvals).toEqual({ 'Braço:Direito': '32' });
    expect(d?.extras.motivos).toEqual(['Quero comer melhor']);
    expect(normalizeDraft({ screen: 'nada' })?.screen).toBe('splash');
  });
  it('confirmar não sobrescreve dados base nem zera ritmo/meta', () => {
    const base = { ...emptyBase, weight: 90, height: 175, age: 40, objective: 'Manter' as const, pace: 0.5, targetWeight: 82 };
    const draft = { ...emptyDraft, objective: 'Perder' as const, numbers: { weight: '88', height: '', age: '', targetWeight: '' } };
    const merged = mergeBase(base, draft);
    expect(merged).toMatchObject({ weight: 88, height: 175, age: 40, objective: 'Perder', pace: 0.5, targetWeight: 82 });
    expect(mergeBase(base, null)).toEqual(base);
  });
  it('recarregar não abre em branco: números vêm do rascunho ou do salvo', () => {
    const base = { ...emptyBase, weight: 90, height: 175, age: 40, targetWeight: 82 };
    expect(initialNumbers(base, null, null)).toEqual({ weight: '90', height: '175', age: '40', targetWeight: '82' });
    const draft = { ...emptyDraft, numbers: { weight: '88', height: '', age: '', targetWeight: '' } };
    expect(initialNumbers(base, draft, null).weight).toBe('88');
    expect(initialNumbers(emptyBase, null, 77).weight).toBe('77');
  });
  it('valida faixa em cada tela numérica', () => {
    expect(numberProblem('weight', '20')).toContain('30 a 300');
    expect(numberProblem('weight', '80,5')).toBeNull();
    expect(numberProblem('height', '90')).toContain('100 a 250');
    expect(numberProblem('age', '17')).toContain('18 anos');
    expect(numberProblem('age', '30,5')).toContain('anos completos');
    expect(numberProblem('targetWeight', '')).toBeNull();
    expect(numberProblem('targetWeight', '400')).toContain('30 a 300');
    expect(numberProblem('weight', '')).toContain('Digite');
  });
  it('pular antes das metas retoma depois; depois das metas conclui preservando', () => {
    expect(skipOutcome(null)).toBe('retomar');
    expect(skipOutcome(emptyDraft)).toBe('retomar');
    expect(skipOutcome({ ...emptyDraft, metasConfirmed: true })).toBe('concluir');
  });
  it('nome da conta pré-preenche e perfil vence', () => {
    expect(knownName('você', 'Lucas Nunes')).toBe('Lucas Nunes');
    expect(knownName('Lu', 'Lucas Nunes')).toBe('Lu');
    expect(knownName('você', '')).toBe('');
  });
  it('extras normalizados e registro vira modo inicial da refeição', () => {
    expect(normalizeExtras({ motivos: 'x', registro: 'outro', fds: 'talvez' })).toEqual({ motivos: [], registro: '', fds: '' });
    expect(registroInitialMode('Tirando foto com IA')).toBe('foto');
    expect(registroInitialMode('Digitando cada alimento')).toBeNull();
  });
});
