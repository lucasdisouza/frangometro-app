
export type RecordKind = 'meal' | 'water' | 'mood' | 'sleep' | 'weight' | 'metric' | 'workout' | 'activity' | 'note';
export type JournalRecord = { id: string; at: string; kind: RecordKind; name: string; value: number; unit: string; text?: string; tags?: string[]; source: 'registro manual'; details?: string; slotId?: string; mealId?:string };
export type MealSlot = { id: string; name: string; time: string; hidden?: boolean };
import type { MicroSnapshot } from './micronutrientes';
export type SavedPlate = { micros?: MicroSnapshot | undefined; id: string; name: string; detail: string; calories: number; protein: number; carbs: number; fat: number; fiber?: number; portion: number; unit: string; category: 'Refeições' | 'Alimentos' | 'Receitas' };
export const periodicities = ['Diária', 'Semanal', 'Quinzenal', 'Mensal', 'Quando eu quiser'] as const;
export type Periodicity = typeof periodicities[number];
export type Metric = { id: string; name: string; side: 'Sem lado' | 'Esquerdo' | 'Direito'; unit: string; period: Periodicity; reminder: boolean };
export const moodLabels = ['Péssimo','Meio bleh','De boa','Bem demais','No auge'];
export function validMood(value: number) { return Number.isInteger(value) && value >= 1 && value <= 5; }
export function nextMetricDate(at: string, period: Periodicity) {
 if (period === 'Quando eu quiser') return null;
 const date = new Date(at);
 if (period === 'Mensal') { const day=date.getUTCDate();date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+1);const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();date.setUTCDate(Math.min(day,last)); }
 else date.setUTCDate(date.getUTCDate()+({Diária:1,Semanal:7,Quinzenal:14}[period]));
 return date.toISOString();
}
export function riskSignal(text: string, level?: number) {
 const normalized=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 return level===1 || /me (machucar|matar)|suicid|nao (quero|aguento) (mais )?viver|sem esperanca|desesperanc|compuls|vomit|ficar sem comer|parar de comer|restricao extrema/.test(normalized);
}
const moodVoice: Record<string, string[]> = {
 trabalho:['O expediente já falou demais. Aqui ele não preside a reunião.','Trabalho pesou? Meu boné entende de reunião que podia ser e-mail.','O chefe não tem acesso a este diário. Pode desabafar.'],
 sono:['O café apresentou currículo de travesseiro. Foi reprovado.','Sono curto cobra juros. Hoje a gente pega leve e bebe água.','Noite mal dormida: o sofá agradece a visita, mas eu aconselho cama cedo.'],
 treino:['O halter ouviu o relato. Pela primeira vez ficou quieto.','Treino mexe com a cabeça também. Obrigado por contar.','Anotei. O sofá já está sabendo e fingindo indiferença.'],
 dia:['Li seu relato. Meu boné está ouvindo; a palestra foi cancelada.','Humor anotado. Não vou transformar isso num podcast.','O sentimento entrou. O julgamento ficou na porta.','Nem todo dia pede trilha sonora de vitória. O de hoje também vale.'],
};
export function moodResponse(text: string, tags: string[], level: number) {
 if (riskSignal(text,level)) return 'Sinto muito que esteja difícil. Você merece apoio e não precisa enfrentar isso sem companhia.';
 const context=/trabalh|reuniao|chefe/i.test(text)||tags.includes('trabalho')?'trabalho':/sono|dormi|cans/i.test(text)||tags.includes('sono')?'sono':/trein/i.test(text)||tags.includes('treino')?'treino':'dia';
 const lines=moodVoice[context]??moodVoice['dia']??[];
 const hash=[...text].reduce((n,ch)=>(n*31+ch.charCodeAt(0))>>>0,level);
 return lines[hash%lines.length]??'';
}
export function periodRecords(records: JournalRecord[], days: number, now: string) {
 const end=new Date(now).getTime();const start=new Date(now);start.setHours(0,0,0,0);start.setDate(start.getDate()-days+1);
 return records.filter(r=>new Date(r.at).getTime()>=start.getTime()&&new Date(r.at).getTime()<=end);
}
export function reportSummary(records: JournalRecord[]) {
 const kinds: RecordKind[]=['meal','workout','activity','water','mood','sleep','weight','metric'];
 return kinds.map(kind=>({kind,count:records.filter(r=>r.kind===kind).length,records:records.filter(r=>r.kind===kind)}));
}