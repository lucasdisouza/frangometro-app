// Normalizador de estado gravado/sincronizado.
//
// JSON válido com formato errado (ex.: `meals={}`, `records=[null]`, rotina
// sem `exercises`) não pode derrubar a tela em loop: tudo que entra do
// aparelho, da conta ou de uma cópia restaurada passa por aqui e sai no
// formato que as telas esperam. Item inválido é descartado ou completado com
// padrão seguro; item válido é preservado como está (mesma referência quando
// nada muda, para não disparar sincronia à toa).
import { sanitizeMeal } from './meal-sanitize';
import { repairCustomExercises } from './data-repair';
import { emptyBase, genericTargets } from './personal-target-rules';
import { emptyBodyGoals } from './body-goal-rules';
import { emptyExtras, normalizeDraft, normalizeExtras } from './onboarding-draft-rules';
import { defaultMealSlots } from './meal-schedule';
import { normalizeReminderConfig } from '@/lib/reminder-rules';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const bool = (v: unknown, fallback = false): boolean => (typeof v === 'boolean' ? v : fallback);
const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(',', '.')) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const clamp = (v: unknown, min: number, max: number, fallback = min): number =>
  Math.min(max, Math.max(min, num(v, fallback)));
const nullableNum = (v: unknown, min: number, max: number): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = num(v, NaN);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  typeof v === 'string' && (options as readonly string[]).includes(v) ? (v as T) : fallback;
const validDate = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && Number.isFinite(Date.parse(v));
const dateKeyOk = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(`${v}T12:00:00`));
const timeOk = (v: unknown): v is string =>
  typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const stringList = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0))] : [];
const objList = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);

/** Mapa texto→texto (exercise-links, exceções do plano etc.). */
function stringMap(v: unknown): Record<string, string> {
  if (!isObj(v)) return {};
  return Object.fromEntries(
    Object.entries(v).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

// ── Treino ────────────────────────────────────────────────────────────────
// Tetos generosos: cobrem leg press/sled e cardio longo sem aceitar absurdo.
export const SET_CAPS = { kg: 1000, reps: 1000, rest: 3600, rpe: 10 } as const;

function normalizeSet(raw: unknown): Obj | null {
  if (!isObj(raw)) return null;
  return {
    ...raw,
    kg: clamp(raw['kg'], 0, 86400, 0), // kg vira SEG em exercício de tempo; teto fino é da entrada
    reps: clamp(raw['reps'], 0, 1000, 0),
    done: bool(raw['done']),
    type: oneOf(raw['type'], ['', 'W', 'D', 'F'] as const, ''),
    rpe: clamp(raw['rpe'], 0, SET_CAPS.rpe, 8),
    ...(typeof raw['note'] === 'string' ? { note: raw['note'] } : {}),
  };
}

function normalizeWorkoutExercise(raw: unknown): Obj | null {
  if (!isObj(raw) || typeof raw['id'] !== 'string' || !raw['id']) return null;
  const sets = Array.isArray(raw['sets'])
    ? raw['sets'].map(normalizeSet).filter((s): s is Obj => s !== null)
    : [];
  const min = clamp(raw['min'], 0, 1000, 8);
  const max = Math.max(min, clamp(raw['max'], 0, 1000, 12));
  return {
    ...raw,
    id: raw['id'],
    sets,
    rest: Math.round(clamp(raw['rest'], 0, SET_CAPS.rest, 90)),
    min,
    max,
    note: str(raw['note']),
    ...(typeof raw['title'] === 'string' ? { title: raw['title'] } : {}),
    ...(typeof raw['superset'] === 'boolean' ? { superset: raw['superset'] } : {}),
  };
}

function normalizeExercises(v: unknown): Obj[] {
  return Array.isArray(v)
    ? v.map(normalizeWorkoutExercise).filter((e): e is Obj => e !== null)
    : [];
}

function normalizeRoutine(raw: unknown): Obj | null {
  if (!isObj(raw) || typeof raw['id'] !== 'string' || !raw['id']) return null;
  return {
    ...raw,
    id: raw['id'],
    name: str(raw['name']).trim().slice(0, 60) || 'Rotina',
    exercises: normalizeExercises(raw['exercises']),
  };
}

function normalizeWorkout(raw: unknown): Obj | null {
  if (!isObj(raw) || typeof raw['id'] !== 'string' || !raw['id']) return null;
  const start = num(raw['start'], NaN);
  if (!Number.isFinite(start) || start <= 0) return null;
  const end = num(raw['end'], NaN);
  return {
    ...raw,
    id: raw['id'],
    name: str(raw['name']).trim().slice(0, 80) || 'Treino',
    start,
    ...(Number.isFinite(end) && end >= start ? { end } : {}),
    exercises: normalizeExercises(raw['exercises']),
    origin: oneOf(raw['origin'], ['App', 'Hevy', 'Painel'] as const, 'App'),
    note: str(raw['note']),
  };
}

function normalizePlan(raw: unknown, fallback: unknown): Obj {
  const base = isObj(fallback) ? fallback : { start: '', days: [], exceptions: {} };
  if (!isObj(raw)) return { ...base, days: stringList(base['days']), exceptions: stringMap(base['exceptions']) };
  const exceptions = Object.fromEntries(
    Object.entries(stringMap(raw['exceptions'])).filter(([date]) => dateKeyOk(date)),
  );
  return {
    ...raw,
    start: dateKeyOk(raw['start']) ? raw['start'] : str(base['start']),
    days: Array.isArray(raw['days'])
      ? raw['days'].filter((d): d is string => typeof d === 'string').slice(0, 31)
      : [],
    exceptions,
  };
}

function normalizeTafPlan(raw: unknown): Obj {
  const src = isObj(raw) ? raw : {};
  return {
    competition: str(src['competition']),
    deadline: dateKeyOk(src['deadline']) ? src['deadline'] : '',
    tests: objList(src['tests'])
      .filter(t => typeof t['id'] === 'string' && t['id'])
      .map(t => ({
        ...t,
        id: t['id'],
        name: str(t['name']) || 'Teste',
        unit: str(t['unit']),
        target: clamp(t['target'], 0, 1_000_000, 0),
        current: clamp(t['current'], 0, 1_000_000, 0),
        ...(t['direction'] === 'increase' || t['direction'] === 'decrease'
          ? { direction: t['direction'] }
          : {}),
      })),
  };
}

// ── Diário / refeições ────────────────────────────────────────────────────
const RECORD_KINDS = ['meal', 'water', 'mood', 'sleep', 'weight', 'metric', 'workout', 'activity', 'note'] as const;

function normalizeRecord(raw: unknown): Obj | null {
  if (!isObj(raw)) return null;
  if (typeof raw['id'] !== 'string' || !raw['id']) return null;
  if (!validDate(raw['at'])) return null;
  const kind = oneOf(raw['kind'], RECORD_KINDS, 'note');
  const value = num(raw['value'], NaN);
  if (!Number.isFinite(value)) return null;
  // Peso fora da faixa do app não vira peso atual nem quebra gráfico.
  if (kind === 'weight' && (value < 30 || value > 300)) return null;
  return {
    ...raw,
    id: raw['id'],
    at: raw['at'],
    kind,
    name: str(raw['name']).trim().slice(0, 120) || 'Registro',
    value: clamp(value, -1_000_000, 1_000_000, 0),
    unit: str(raw['unit']),
    source: 'registro manual',
    ...(Array.isArray(raw['tags']) ? { tags: stringList(raw['tags']) } : {}),
  };
}

function normalizeMeal(raw: unknown): Obj | null {
  if (!isObj(raw)) return null;
  const clean = sanitizeMeal({ ...raw }) as Obj;
  return {
    ...clean,
    detail: str(raw['detail']).slice(0, 300),
    time: str(raw['time']) || 'Agora',
    ...(typeof raw['id'] === 'string' && raw['id'] ? { id: raw['id'] } : {}),
    ...(validDate(raw['at']) ? { at: raw['at'] } : {}),
    ...(typeof raw['slotId'] === 'string' && raw['slotId'] ? { slotId: raw['slotId'] } : {}),
    ...(isObj(raw['micros']) ? { micros: raw['micros'] } : {}),
  };
}

function normalizePlate(raw: unknown): Obj | null {
  if (!isObj(raw) || typeof raw['id'] !== 'string' || !raw['id']) return null;
  const clean = sanitizeMeal({ ...raw }) as Obj;
  return {
    ...clean,
    id: raw['id'],
    detail: str(raw['detail']).slice(0, 300),
    protein: clamp(raw['protein'], 0, 2000, 0),
    carbs: clamp(raw['carbs'], 0, 2000, 0),
    fat: clamp(raw['fat'], 0, 2000, 0),
    fiber: clamp(raw['fiber'], 0, 2000, 0),
    portion: clamp(raw['portion'], 0, 10000, 0),
    unit: str(raw['unit']) || 'g',
    category: oneOf(raw['category'], ['Refeições', 'Alimentos', 'Receitas'] as const, 'Alimentos'),
    ...(isObj(raw['micros']) ? { micros: raw['micros'] } : {}),
  };
}

// ── Objetos de configuração ───────────────────────────────────────────────
function normalizeProfile(raw: unknown, fallback: unknown): Obj {
  const base = isObj(fallback) ? fallback : { name: 'você', ...genericTargets, step: 2, taf: false };
  const src = isObj(raw) ? raw : {};
  const target = (key: string, min: number, max: number) =>
    clamp(src[key], min, max, num(base[key], genericTargets[key as keyof typeof genericTargets] ?? 0));
  return {
    ...base,
    ...src,
    name: str(src['name'], str(base['name'], 'você')).trim().slice(0, 60) || 'você',
    calories: target('calories', 0, 20000),
    protein: target('protein', 0, 2000),
    carbs: target('carbs', 0, 2000),
    fat: target('fat', 0, 2000),
    fiber: target('fiber', 0, 2000),
    water: target('water', 0, 20000),
    step: clamp(src['step'], 0, 100, num(base['step'], 2)),
    taf: bool(src['taf'], bool(base['taf'])),
  };
}

function normalizeBase(raw: unknown): Obj {
  const src = isObj(raw) ? raw : {};
  return {
    weight: nullableNum(src['weight'], 30, 300),
    height: nullableNum(src['height'], 100, 250),
    age: (() => {
      const age = nullableNum(src['age'], 18, 100);
      return age === null ? null : Math.round(age);
    })(),
    formula: oneOf(
      src['formula'],
      ['Feminina', 'Masculina', 'Média das duas', 'Prefiro não informar'] as const,
      emptyBase.formula,
    ),
    activity: oneOf(
      src['activity'],
      ['Sedentário', 'Leve', 'Moderado', 'Intenso', 'Muito intenso'] as const,
      emptyBase.activity,
    ),
    objective: oneOf(src['objective'], ['Manter', 'Perder', 'Ganhar'] as const, emptyBase.objective),
    pace: clamp(src['pace'], 0, 1, emptyBase.pace),
    targetWeight: nullableNum(src['targetWeight'], 30, 300),
  };
}

function normalizeBodyGoals(raw: unknown): Obj {
  const src = isObj(raw) ? raw : {};
  const starts: Obj = {};
  if (isObj(src['starts'])) {
    for (const key of ['weight', 'fat', 'lean'] as const) {
      const start = src['starts'][key];
      if (isObj(start) && Number.isFinite(num(start['value'], NaN)) && validDate(start['at'])) {
        starts[key] = { value: num(start['value']), at: start['at'] };
      }
    }
  }
  return {
    fatTarget: nullableNum(src['fatTarget'], 1, 70),
    leanTarget: nullableNum(src['leanTarget'], 10, 200),
    starts,
  };
}

function normalizeTargets(raw: unknown): Obj {
  const src = isObj(raw) ? raw : {};
  return {
    calories: clamp(src['calories'], 0, 20000, genericTargets.calories),
    protein: clamp(src['protein'], 0, 2000, genericTargets.protein),
    carbs: clamp(src['carbs'], 0, 2000, genericTargets.carbs),
    fat: clamp(src['fat'], 0, 2000, genericTargets.fat),
    fiber: clamp(src['fiber'], 0, 2000, genericTargets.fiber),
    water: clamp(src['water'], 0, 20000, genericTargets.water),
  };
}

/** Formato genérico a partir do padrão: tipo errado volta ao padrão. */
function byShape(value: unknown, fallback: unknown): unknown {
  if (Array.isArray(fallback)) {
    if (!Array.isArray(value)) return fallback;
    // Lista de objetos: null/escalar no meio não pode quebrar a tela.
    if (fallback.length && isObj(fallback[0])) return value.filter(isObj);
    return value;
  }
  if (isObj(fallback)) {
    if (!isObj(value)) return fallback;
    const out: Obj = { ...value };
    for (const [key, def] of Object.entries(fallback)) {
      out[key] = key in value ? byShape(value[key], def) : def;
    }
    return out;
  }
  if (typeof fallback === 'number') return Number.isFinite(num(value, NaN)) ? num(value) : fallback;
  if (typeof fallback === 'boolean') return bool(value, fallback);
  if (typeof fallback === 'string') return str(value, fallback);
  return value === undefined ? fallback : value;
}

const OBJECT_LIST_KEYS = new Set([
  'rael-answers', 'rael-visits', 'taf-log', 'primary-training-log', 'taf-tests',
  'target-history', 'legacy-imports',
]);

/**
 * Normaliza um documento pelo nome da chave. `fallback` é o padrão da tela
 * (useLocalState) ou o padrão registrado (sincronia/cópia).
 */
export function normalizeStoredValue<T>(key: string, value: unknown, fallback: T): T {
  const done = (v: unknown) => v as T;
  switch (key) {
    case 'meals':
      return done(Array.isArray(value) ? value.map(normalizeMeal).filter(Boolean) : []);
    case 'records':
      return done(Array.isArray(value) ? value.map(normalizeRecord).filter(Boolean) : []);
    case 'routines':
      return done(Array.isArray(value) ? value.map(normalizeRoutine).filter(Boolean) : fallback);
    case 'history':
      return done(Array.isArray(value) ? value.map(normalizeWorkout).filter(Boolean) : fallback);
    case 'active-workout':
      return done(value === null || value === undefined ? null : normalizeWorkout(value));
    case 'custom-exercises':
      return done(repairCustomExercises(objList(value) as never[]));
    case 'slots': {
      const slots = objList(value)
        .filter(s => typeof s['id'] === 'string' && s['id'])
        .map(s => ({
          ...s,
          id: s['id'],
          name: str(s['name']).trim().slice(0, 60) || 'Refeição',
          time: timeOk(s['time']) ? s['time'] : '12:00',
          ...(typeof s['hidden'] === 'boolean' ? { hidden: s['hidden'] } : {}),
        }));
      return done(slots.length ? slots : structuredClone(defaultMealSlots));
    }
    case 'plates':
      return done(Array.isArray(value) ? value.map(normalizePlate).filter(Boolean) : []);
    case 'metrics':
      return done(
        objList(value)
          .filter(m => typeof m['id'] === 'string' && m['id'])
          .map(m => ({
            ...m,
            id: m['id'],
            name: str(m['name']).trim().slice(0, 60) || 'Medida',
            side: oneOf(m['side'], ['Sem lado', 'Esquerdo', 'Direito'] as const, 'Sem lado'),
            unit: str(m['unit']) || 'cm',
            period: oneOf(
              m['period'],
              ['Diária', 'Semanal', 'Quinzenal', 'Mensal', 'Quando eu quiser'] as const,
              'Semanal',
            ),
            reminder: bool(m['reminder']),
          })),
      );
    case 'goals':
      return done(
        objList(value)
          .filter(g => typeof g['id'] === 'string' && g['id'])
          .map(g => ({
            ...g,
            id: g['id'],
            name: str(g['name']).trim().slice(0, 80) || 'Objetivo',
            target: clamp(g['target'], 0, 1_000_000, 0),
            current: clamp(g['current'], 0, 1_000_000, 0),
            unit: str(g['unit']),
            start: dateKeyOk(g['start']) ? g['start'] : '',
            end: dateKeyOk(g['end']) ? g['end'] : '',
            ...(Array.isArray(g['log'])
              ? {
                  log: objList(g['log'])
                    .filter(e => validDate(e['at']) && Number.isFinite(num(e['value'], NaN)))
                    .map(e => ({ at: e['at'], value: num(e['value']) })),
                }
              : {}),
            ...(Array.isArray(g['plan']) ? { plan: stringList(g['plan']) } : {}),
          })),
      );
    case 'photos':
      return done(
        objList(value)
          .filter(p => typeof p['id'] === 'string' && p['id'] && typeof p['src'] === 'string')
          .map(p => ({
            ...p,
            id: p['id'],
            at: validDate(p['at']) ? p['at'] : new Date(0).toISOString(),
            view: str(p['view']) || 'frente',
            src: p['src'],
          })),
      );
    case 'training-plan':
    case 'secondary-training-plan':
      return done(normalizePlan(value, fallback));
    case 'taf-plan':
    case 'primary-training-tracking':
      return done(normalizeTafPlan(value));
    case 'profile':
      return done(normalizeProfile(value, fallback));
    case 'base-data':
      return done(normalizeBase(value));
    case 'body-goals':
      return done(normalizeBodyGoals(value));
    case 'onboarding-extras':
      return done(normalizeExtras(value));
    case 'onboarding-draft':
      return done(normalizeDraft(value));
    case 'reminders':
      return done(normalizeReminderConfig(value));
    case 'target-manual':
      return done(
        Array.isArray(value)
          ? [...new Set(value.filter(v =>
              ['calories', 'protein', 'carbs', 'fat', 'fiber', 'water'].includes(String(v)),
            ))]
          : [],
      );
    case 'target-history':
      return done(
        objList(value)
          .filter(e => validDate(e['at']))
          .map(e => ({ at: e['at'], targets: normalizeTargets(e['targets']), source: str(e['source']) })),
      );
    case 'progress-undo': {
      if (!isObj(value)) return done({});
      return done(
        Object.fromEntries(
          Object.entries(value)
            .map(([id, routine]) => [id, normalizeRoutine(routine)] as const)
            .filter((entry): entry is [string, Obj] => entry[1] !== null),
        ),
      );
    }
    case 'exercise-links':
    case 'legacy-extras':
    case 'plateau-dismissed':
    case 'progression-dismissed':
      return done(isObj(value) ? value : {});
    case 'health-sync':
    case 'strava-sync':
      return done(
        isObj(value)
          ? Object.fromEntries(
              Object.entries(value).filter(([, v]) => isObj(v) || Number.isFinite(num(v, NaN))),
            )
          : {},
      );
    case 'shopping-list': {
      const src = isObj(value) ? value : {};
      return done({
        checked: stringList(src['checked']),
        hidden: stringList(src['hidden']),
        extra: objList(src['extra'])
          .filter(e => typeof e['key'] === 'string' && e['key'])
          .map(e => ({ key: e['key'], name: str(e['name']).trim().slice(0, 80) || 'Item' })),
      });
    }
    case 'plate-stock':
      return done(
        objList(value)
          .map(p => ({
            ...p,
            kg: clamp(p['kg'], 0, 100, 0),
            count: Math.round(clamp(p['count'], 0, 100, 0)),
          }))
          .filter(p => p.kg > 0),
      );
    case 'concept':
      return done(oneOf(value, ['clube', 'pista', 'caderno'] as const, 'clube'));
    case 'theme':
      return done(oneOf(value, ['auto', 'light', 'dark'] as const, 'auto'));
    case 'hidden-routines':
    case 'ended-workouts':
    case 'deleted-workouts':
      return done(stringList(value));
    case 'deleted-items':
      return done(normalizeDeletedItems(value));
    case 'painel-link':
      return done(
        isObj(value) && typeof value['hash'] === 'string' && validDate(value['at'])
          ? { hash: value['hash'], at: value['at'] }
          : null,
      );
    case 'convite-conta-fechado':
    case 'last-target-suggestion':
      return done(
        typeof value === 'number' && Number.isFinite(value)
          ? value
          : typeof value === 'string' && value
            ? value
            : null,
      );
    default:
      if (OBJECT_LIST_KEYS.has(key)) return done(objList(value));
      return done(byShape(value, fallback));
  }
}

/** Padrões registrados para sincronia/restauração, onde não há tela chamando. */
export const SYNC_DEFAULTS: Record<string, unknown> = {
  concept: 'clube',
  consent: false,
  'custom-exercises': [],
  goals: [],
  history: [],
  meals: [],
  metrics: [],
  onboarded: false,
  photos: [],
  'plate-bar': 20,
  'plate-stock': [],
  'plate-total': 60,
  plates: [],
  profile: { name: 'você', ...genericTargets, step: 2, taf: false },
  records: [],
  routines: [],
  'hidden-routines': [],
  slots: defaultMealSlots,
  sound: false,
  'taf-log': [],
  'taf-plan': { competition: '', deadline: '', tests: [] },
  'taf-tests': [],
  'training-notice-seen': false,
  'training-plan': { start: '', days: [], exceptions: {} },
  vibration: false,
  'rael-answers': [],
  'rael-visits': [],
  'base-data': emptyBase,
  'target-manual': [],
  'target-history': [],
  'last-target-suggestion': null,
  'onboarding-draft': null,
  'onboarding-extras': emptyExtras,
  reminders: null,
  'secondary-training-plan': { start: '', days: [], exceptions: {} },
  'primary-training-tracking': { competition: '', deadline: '', tests: [] },
  'primary-training-log': [],
  'progress-undo': {},
  'legacy-imports': [],
  'legacy-extras': {},
  'ended-workouts': [],
  'deleted-workouts': [],
  'deleted-items': {},
  'body-goals': emptyBodyGoals,
  'painel-link': null,
  'novidades-vista': '',
  'shopping-list': { checked: [], hidden: [], extra: [] },
};

export function normalizeSyncValue(key: string, value: unknown): unknown {
  return normalizeStoredValue(key, value, SYNC_DEFAULTS[key] ?? null);
}

// ── Tombstones: apagar offline não ressuscita no merge ────────────────────
// Documento sincronizado `deleted-items`: { [chave]: { [id]: apagadoEm } }.
export type DeletedItems = Record<string, Record<string, number>>;
export const DELETED_ITEMS_KEY = 'deleted-items';
const TOMBSTONE_TTL_MS = 180 * 24 * 3600_000;

export function normalizeDeletedItems(value: unknown, now = Date.now()): DeletedItems {
  if (!isObj(value)) return {};
  const out: DeletedItems = {};
  for (const [key, ids] of Object.entries(value)) {
    if (!isObj(ids)) continue;
    const kept: Record<string, number> = {};
    for (const [id, at] of Object.entries(ids)) {
      const when = num(at, NaN);
      if (id && Number.isFinite(when) && when > 0 && now - when < TOMBSTONE_TTL_MS) kept[id] = when;
    }
    if (Object.keys(kept).length) out[key] = kept;
  }
  return out;
}

/** Junta tombstones de dois aparelhos: vale a exclusão mais recente. */
export function mergeDeletedItems(a: unknown, b: unknown, now = Date.now()): DeletedItems {
  const out = normalizeDeletedItems(a, now);
  for (const [key, ids] of Object.entries(normalizeDeletedItems(b, now))) {
    out[key] = { ...(out[key] ?? {}) };
    for (const [id, at] of Object.entries(ids)) out[key][id] = Math.max(out[key][id] ?? 0, at);
  }
  return out;
}

export function itemId(item: unknown): string | null {
  if (!isObj(item)) return null;
  if (typeof item['id'] === 'string' && item['id']) return item['id'];
  if (typeof item['legacyId'] === 'string' && item['legacyId']) return item['legacyId'];
  return null;
}

/** Remove de uma lista os itens com tombstone (excluídos em algum aparelho). */
export function withoutDeletedItems<T>(key: string, list: T, deleted: unknown): T {
  if (!Array.isArray(list)) return list;
  const ids = normalizeDeletedItems(deleted)[key];
  if (!ids) return list;
  const kept = list.filter(item => {
    const id = itemId(item);
    return !id || !(id in ids);
  });
  return (kept.length === list.length ? list : kept) as T;
}
