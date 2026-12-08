import { describe, expect, it } from 'vitest';
import { onboardingData, onboardingSteps, onboardingTargets, targetProblem } from '../components/frangometro/onboarding-form-rules';
import { emptyBase, genericTargets } from '../components/frangometro/personal-target-rules';

describe('formulário inicial', () => {
  it('mantém oito passos sem pedir plano secundário', () => {
    expect(onboardingSteps).toEqual(['Objetivo','Dados base','Fórmula','Atividade','Medidas','Metas','Treino','IA']);
  });
  it('não inventa peso, altura ou idade vazios', () => {
    expect(onboardingData(emptyBase, { weight:'',height:'',age:'',targetWeight:'' }).success).toBe(false);
  });
  it('aceita vírgula e meta de peso opcional', () => {
    const parsed=onboardingData(emptyBase,{weight:'80,5',height:'180',age:'30',targetWeight:''});
    expect(parsed.success).toBe(true);
    if(parsed.success) { expect(parsed.data.weight).toBe(80.5); expect(parsed.data.targetWeight).toBe(null); expect(onboardingTargets(parsed.data).targets.water).toBe(2818); }
  });
  it('valida metas antes da confirmação', () => {
    expect(targetProblem(genericTargets)).toBe(null);
    expect(targetProblem({...genericTargets,calories:0})).not.toBe(null);
    expect(targetProblem({...genericTargets,protein:NaN})).not.toBe(null);
  });
});