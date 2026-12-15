import {useComplete} from './complete-state';
import {useFrango} from './state';
import {dateKey} from './training-plan';
import {uniqueWorkouts,muscleStats} from './workout-analysis';
import {exercises} from './complete-data';
import { pl } from '@/lib/plural';
import { useJournal } from './journal-state';
import { burnedKcal, periodSaldo } from './daily-balance-rules';
export function PeriodInsights({days}:{days:number}){
 const c=useComplete();const s=useFrango();const j=useJournal();const now=Date.now();const start=now-days*86400000;
 const history=uniqueWorkouts(c.history).filter(w=>w.origin!=='Painel');const current=history.filter(w=>w.start>=start);const previous=history.filter(w=>w.start<start&&w.start>=start-days*86400000);
 const meals=s.allMeals.filter(m=>m.at&&!m.id?.startsWith('demo-')&&new Date(m.at).getTime()>=start);const dates=[...new Set(meals.map(m=>dateKey(m.at??'')))];const completeDays=dates.filter(d=>meals.filter(m=>dateKey(m.at??'')===d).length>=2);const saldo=periodSaldo(completeDays.map(d=>({ingested:meals.filter(m=>dateKey(m.at??'')===d).reduce((sum,m)=>sum+m.calories,0),burned:burnedKcal(j.records,history,at=>dateKey(at),d,c.baseData.weight)})),c.baseData);
 const macros=(key:'protein'|'carbs'|'fat')=>dates.length?(meals.reduce((n,m)=>n+(m[key]??0),0)/dates.length).toFixed(1):'—';
 const library=[...exercises,...c.customExercises];const groups=[...new Set(library.map(e=>e.grupo_muscular))];
 return <section className="section-space period-insights"><h2>Indicadores · {days} dias</h2><div className="metric-strip"><span>Dias com refeições<strong>{dates.length}</strong></span><span>Saldo · dias com 2 refeições<strong>{saldo!==null?`${saldo>0?'+':''}${saldo.toLocaleString('pt-BR')} kcal`:'—'}</strong></span><span>Sessões vs. período anterior<strong>{current.length} / {previous.length}</strong></span></div><p className="e-muted">Saldo é a mesma conta do dia: ingerido − (basal + treino líquido), só nos {pl(completeDays.length,'dia','dias')} com pelo menos duas refeições{saldo===null&&completeDays.length?' — complete os dados base para estimar o gasto':''}. Não estima dias sem registro nem substitui uma avaliação de alimentação.</p><p>Macros médios por dia registrado: proteína {macros('protein')} g · carboidratos {macros('carbs')} g · gorduras {macros('fat')} g.</p><details><summary>Séries concluídas por grupo muscular</summary>{groups.map(g=>{const stats=muscleStats(history,library,g,days,now);return <p className="e-muted" key={g}>{g}: {stats.series} séries</p>;})}</details></section>;
}