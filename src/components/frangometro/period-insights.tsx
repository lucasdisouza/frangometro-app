import {useComplete} from './complete-state';
import {useFrango} from './state';
import {dateKey} from './training-plan';
import {uniqueWorkouts,muscleStats} from './workout-analysis';
import {exercises} from './complete-data';
import { pl } from '@/lib/plural';
export function PeriodInsights({days}:{days:number}){
 const c=useComplete();const s=useFrango();const now=Date.now();const start=now-days*86400000;
 const history=uniqueWorkouts(c.history).filter(w=>w.origin!=='Painel');const current=history.filter(w=>w.start>=start);const previous=history.filter(w=>w.start<start&&w.start>=start-days*86400000);
 const meals=s.allMeals.filter(m=>m.at&&!m.id?.startsWith('demo-')&&new Date(m.at).getTime()>=start);const dates=[...new Set(meals.map(m=>dateKey(m.at??'')))];const completeDays=dates.filter(d=>meals.filter(m=>dateKey(m.at??'')===d).length>=2);const saldo=completeDays.reduce((n,d)=>n+meals.filter(m=>dateKey(m.at??'')===d).reduce((sum,m)=>sum+m.calories,0)-c.profile.calories,0);
 const macros=(key:'protein'|'carbs'|'fat')=>dates.length?(meals.reduce((n,m)=>n+(m[key]??0),0)/dates.length).toFixed(1):'—';
 const library=[...exercises,...c.customExercises];const groups=[...new Set(library.map(e=>e.grupo_muscular))];
 return <section className="section-space period-insights"><h2>Indicadores · {days} dias</h2><div className="metric-strip"><span>Dias com refeições<strong>{dates.length}</strong></span><span>Saldo · dias com 2 refeições<strong>{completeDays.length?`${saldo.toLocaleString('pt-BR',{maximumFractionDigits:2})} kcal`:'—'}</strong></span><span>Sessões vs. período anterior<strong>{current.length} / {previous.length}</strong></span></div><p className="e-muted">Saldo usa a meta atual apenas nos {pl(completeDays.length,'dia','dias')} com pelo menos duas refeições. Não estima dias sem registro nem substitui uma avaliação de alimentação.</p><p>Macros médios por dia registrado: proteína {macros('protein')} g · carboidratos {macros('carbs')} g · gorduras {macros('fat')} g.</p><details><summary>Séries concluídas por grupo muscular</summary>{groups.map(g=>{const stats=muscleStats(history,library,g,days,now);return <p className="e-muted" key={g}>{g}: {stats.series} séries</p>;})}</details></section>;
}