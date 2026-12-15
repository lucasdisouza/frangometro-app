// Rascunho retomável do onboarding: regras puras (testadas), sem rede nem tela.
// O rascunho sincroniza como documento da conta; respostas pré-metas nunca se perdem.
import { decimalValue, emptyBase, type BaseData } from './personal-target-rules';

export const onboardingFlow = ['splash', 'conta', 'nome', 'motivos', 'sanfona', 'obj', 'numeros', 'peso', 'altura', 'idade', 'meta', 'formula', 'atividade', 'registro', 'fds', 'medida', 'metas', 'treino', 'agenda', 'compromisso', 'ia'] as const;
export type OnboardingScreen = (typeof onboardingFlow)[number];

/** Telas que a pessoa realmente vê: nome conhecido e chave de IA salva não são pedidos de novo. */
export function visibleFlow(o: { hasName: boolean; hasAiKey: boolean }): OnboardingScreen[] {
  return onboardingFlow.filter(k => !(k === 'nome' && o.hasName) && !(k === 'ia' && o.hasAiKey));
}
export function nextScreen(flow: OnboardingScreen[], key: OnboardingScreen): OnboardingScreen | null {
  const i = flow.indexOf(key);
  return i >= 0 && i < flow.length - 1 ? flow[i + 1]! : null;
}
export function prevScreen(flow: OnboardingScreen[], key: OnboardingScreen): OnboardingScreen | null {
  const i = flow.indexOf(key);
  return i > 0 ? flow[i - 1]! : null;
}

export type OnboardingExtras = { motivos: string[]; registro: string; fds: string };
export const emptyExtras: OnboardingExtras = { motivos: [], registro: '', fds: '' };
export const motivoOptions = ['Quero comer melhor', 'Quero criar rotina de treino', 'Cansei de planilha e app complicado', 'Outro motivo'] as const;
export const registroOptions = ['Tirando foto com IA', 'Digitando cada alimento', 'Um pouco de cada'] as const;

export function normalizeExtras(raw: unknown): OnboardingExtras {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<OnboardingExtras>;
  return {
    motivos: Array.isArray(src.motivos) ? src.motivos.filter((m): m is string => typeof m === 'string' && (motivoOptions as readonly string[]).includes(m)) : [],
    registro: typeof src.registro === 'string' && (registroOptions as readonly string[]).includes(src.registro) ? src.registro : '',
    fds: src.fds === 'Sim' || src.fds === 'Não' ? src.fds : '',
  };
}
/** Modo inicial de lançar refeição conforme a preferência respondida (uso real do `registro`). */
export function registroInitialMode(registro: string): 'foto' | null {
  return registro === 'Tirando foto com IA' ? 'foto' : null;
}

export type OnboardingNumbers = Record<'weight' | 'height' | 'age' | 'targetWeight', string>;
export type OnboardingDraft = {
  screen: OnboardingScreen;
  name: string;
  extras: OnboardingExtras;
  objective: BaseData['objective'] | '';
  formula: BaseData['formula'] | '';
  activity: BaseData['activity'] | '';
  numbers: OnboardingNumbers;
  mvals: Record<string, string>;
  metasConfirmed: boolean;
};
export const emptyDraft: OnboardingDraft = {
  screen: 'splash', name: '', extras: emptyExtras, objective: '', formula: '', activity: '',
  numbers: { weight: '', height: '', age: '', targetWeight: '' }, mvals: {}, metasConfirmed: false,
};

const str = (v: unknown) => (typeof v === 'string' ? v : '');
export function normalizeDraft(raw: unknown): OnboardingDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Partial<OnboardingDraft> & Record<string, unknown>;
  const numbers = (src.numbers && typeof src.numbers === 'object' ? src.numbers : {}) as Partial<OnboardingNumbers>;
  const mvals = (src.mvals && typeof src.mvals === 'object' ? src.mvals : {}) as Record<string, unknown>;
  return {
    screen: (onboardingFlow as readonly string[]).includes(str(src.screen)) ? (str(src.screen) as OnboardingScreen) : 'splash',
    name: str(src.name).slice(0, 40),
    extras: normalizeExtras(src.extras),
    objective: (['Perder', 'Manter', 'Ganhar'] as string[]).includes(str(src.objective)) ? (str(src.objective) as BaseData['objective']) : '',
    formula: (['Feminina', 'Masculina', 'Média das duas', 'Prefiro não informar'] as string[]).includes(str(src.formula)) ? (str(src.formula) as BaseData['formula']) : '',
    activity: (['Sedentário', 'Leve', 'Moderado', 'Intenso', 'Muito intenso'] as string[]).includes(str(src.activity)) ? (str(src.activity) as BaseData['activity']) : '',
    numbers: { weight: str(numbers.weight), height: str(numbers.height), age: str(numbers.age), targetWeight: str(numbers.targetWeight) },
    mvals: Object.fromEntries(Object.entries(mvals).filter(([, v]) => typeof v === 'string')) as Record<string, string>,
    metasConfirmed: src.metasConfirmed === true,
  };
}

/**
 * Dados base de trabalho: o que já estava salvo é a base (ritmo e meta de peso
 * nunca zeram) e só o que a pessoa respondeu no rascunho entra por cima.
 */
export function mergeBase(base: BaseData, draft: OnboardingDraft | null): BaseData {
  const out: BaseData = { ...emptyBase, ...base };
  if (!draft) return out;
  if (draft.objective) out.objective = draft.objective;
  if (draft.formula) out.formula = draft.formula;
  if (draft.activity) out.activity = draft.activity;
  const weight = decimalValue(draft.numbers.weight);
  const height = decimalValue(draft.numbers.height);
  const age = decimalValue(draft.numbers.age);
  const targetWeight = decimalValue(draft.numbers.targetWeight);
  if (weight !== null) out.weight = weight;
  if (height !== null) out.height = height;
  if (age !== null) out.age = age;
  if (targetWeight !== null) out.targetWeight = targetWeight;
  return out;
}
/** Números da tela: rascunho primeiro; sem rascunho, o que já estava salvo (nunca em branco à toa). */
export function initialNumbers(base: BaseData, draft: OnboardingDraft | null, diaryWeight: number | null): OnboardingNumbers {
  const weight = diaryWeight || base.weight;
  return {
    weight: draft?.numbers.weight || (weight ? String(weight) : ''),
    height: draft?.numbers.height || (base.height ? String(base.height) : ''),
    age: draft?.numbers.age || (base.age ? String(base.age) : ''),
    targetWeight: draft?.numbers.targetWeight || (base.targetWeight ? String(base.targetWeight) : ''),
  };
}

/** Validação de faixa de cada tela numérica (antes só a tela de meta conferia). */
export function numberProblem(field: 'weight' | 'height' | 'age' | 'targetWeight', raw: string): string | null {
  if (field === 'targetWeight' && !raw.trim()) return null; // opcional
  const value = decimalValue(raw);
  if (value === null) return 'Digite um número, pode ser aproximado.';
  if (field === 'weight' || field === 'targetWeight') return value < 30 || value > 300 ? 'Peso: use 30 a 300 kg.' : null;
  if (field === 'height') return value < 100 || value > 250 ? 'Altura: use 100 a 250 cm.' : null;
  if (!Number.isInteger(value)) return 'Idade: use anos completos.';
  return value < 18 ? 'O app é para 18 anos ou mais.' : value > 100 ? 'Idade: use 18 a 100 anos.' : null;
}

/**
 * Pular/X/fora: antes das metas confirmadas, só fecha por agora e o rascunho
 * fica para retomar (não conclui para sempre). Depois das metas, conclui
 * preservando tudo o que foi respondido.
 */
export function skipOutcome(draft: OnboardingDraft | null): 'retomar' | 'concluir' {
  return draft?.metasConfirmed ? 'concluir' : 'retomar';
}

/** Nome vindo da conta (Google/cadastro) ou do perfil; 'você' é só o valor inicial. */
export function knownName(profileName: string, accountName: string): string {
  const profile = profileName.trim();
  if (profile && profile !== 'você') return profile.slice(0, 40);
  return accountName.trim().replace(/\s+/g, ' ').slice(0, 40);
}
