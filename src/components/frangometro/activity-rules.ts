// Regras puras de atividades fora da academia. MET = equivalente metabólico.
export type ActivityKind = { name: string; met: number; distance: boolean };
export const activityKinds: ActivityKind[] = [
 { name: 'Caminhada', met: 3.5, distance: true },
 { name: 'Corrida', met: 9.8, distance: true },
 { name: 'Bike', met: 7.5, distance: true },
 { name: 'Patins', met: 7, distance: true },
 { name: 'Natação', met: 6, distance: true },
 { name: 'Futebol', met: 7, distance: false },
 { name: 'Beach tennis', met: 6, distance: false },
 { name: 'Vôlei', met: 4, distance: false },
 { name: 'Basquete', met: 6.5, distance: false },
 { name: 'Tênis', met: 7, distance: false },
 { name: 'Lutas', met: 8, distance: false },
 { name: 'Dança', met: 5, distance: false },
 { name: 'Pular corda', met: 10, distance: false },
 { name: 'Trilha', met: 5.5, distance: true },
 { name: 'Remo', met: 7, distance: true },
 { name: 'Elíptico', met: 5, distance: true },
 { name: 'Outra', met: 5, distance: false },
];
export const DEFAULT_MET = 5;
// Calorias: MET × peso × horas, com ajuste leve pelo esforço (1 → −10%, 3 → neutro, 5 → +10%).
export function estimateCalories(met: number, weightKg: number, minutes: number, effort: number) {
 if (!Number.isFinite(met) || !Number.isFinite(weightKg) || !Number.isFinite(minutes) || minutes <= 0 || weightKg <= 0) return 0;
 const factor = 1 + (Math.min(5, Math.max(1, effort)) - 3) * 0.05;
 return Math.round(met * weightKg * (minutes / 60) * factor);
}
// Pace em min/km no formato "6:30 /km"; só faz sentido com distância.
export function paceLabel(minutes: number, km: number) {
 if (!Number.isFinite(minutes) || !Number.isFinite(km) || minutes <= 0 || km <= 0) return null;
 const per = minutes / km;
 const whole = Math.floor(per);
 const seconds = Math.round((per - whole) * 60);
 return `${whole}:${String(seconds).padStart(2, '0')} /km`;
}

// MET por esporte do Strava (sport_type). Valores do Compêndio de Atividades Físicas, iguais aos da lista acima.
const SPORT_MET: Record<string, number> = {
 InlineSkate: 7, RollerSki: 7, Skateboard: 5, Walk: 3.5, Hike: 5.5, Run: 9.8, VirtualRun: 9.8, TrailRun: 9.8,
 Ride: 7.5, VirtualRide: 7.5, EBikeRide: 4.5, MountainBikeRide: 8.5, GravelRide: 7.5, Swim: 6, Rowing: 7, Elliptical: 5,
 Tennis: 7, Soccer: 7, Basketball: 6.5, Volleyball: 4, Dance: 5, Crossfit: 8, StairStepper: 8,
};
/** MET do esporte (sport_type do Strava) ou, na falta, pelo nome da atividade; DEFAULT_MET se nada bate. */
export function metFor(sport: string | null | undefined, name?: string) {
 if (sport && SPORT_MET[sport]) return SPORT_MET[sport]!;
 const n = (name ?? '').toLowerCase();
 if (/patin|skate/.test(n)) return 7;
 return activityKinds.find(a => a.name.toLowerCase() === n)?.met ?? DEFAULT_MET;
}
/** Calorias ESTIMADAS (Strava não mandou): MET × peso × horas. Sem peso, cai nos 5 kcal/min antigos. */
export function fallbackKcal(o: { sport?: string | null | undefined; name?: string | undefined; minutes: number; weightKg?: number | null | undefined }) {
 if (!(o.minutes > 0)) return 0;
 if (!o.weightKg || !(o.weightKg > 0)) return Math.round(o.minutes * 5);
 return Math.round(metFor(o.sport, o.name) * o.weightKg * o.minutes / 60);
}

/** MET da musculação pela densidade de séries de trabalho por hora (descansos incluídos): 4,0 até 10 séries/h, linear até 6,0 com 28 ou mais. */
export function strengthMet(workSets: number, minutes: number) {
 if (!(minutes > 0) || !(workSets > 0)) return 4;
 const perHour = workSets / (minutes / 60);
 return 4 + 2 * Math.min(1, Math.max(0, (perHour - 10) / 18));
}
/** Calorias ESTIMADAS da musculação: MET por densidade × peso × horas. Sem peso, 5 kcal/min (conta antiga). */
export function strengthKcal(o: { minutes: number; workSets: number; weightKg?: number | null | undefined }) {
 if (!(o.minutes > 0)) return 0;
 if (!o.weightKg || !(o.weightKg > 0)) return Math.round(o.minutes * 5);
 return Math.round(strengthMet(o.workSets, o.minutes) * o.weightKg * o.minutes / 60);
}
