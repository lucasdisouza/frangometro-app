import { Link } from '@tanstack/react-router';
import { ArrowRight, Scale } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useFrango } from './state';
import { useComplete } from './complete-state';
import { Sheet } from './electric-parts';
import { mealsForDate } from './meal-record-rules';
import { useDayBalance } from './use-day-balance';
import { dayLabel } from './day-labels';

export function DailyBalance() {
 const s=useFrango();const c=useComplete();const [open,setOpen]=useState(false);
 const meals=mealsForDate(s.allMeals.filter(m=>!m.id?.startsWith('demo-')),s.selectedDate,c.today);
 const result=useDayBalance();
 const format=(value:number)=>value.toLocaleString('pt-BR');
 return <><Button variant="tool" size="touch" className="daily-balance-card" onClick={()=>setOpen(true)} aria-label="Balanço do dia: ver detalhes"><span className="daily-balance-head"><Scale/><strong>Balanço do dia</strong><small>{result.balance===null?'complete o Perfil':result.balance<0?'déficit':result.balance>0?'superávit':'equilíbrio'}</small><ArrowRight/></span><span className="daily-balance-eq"><span><b>{format(result.ingested)}</b><small>consumidas</small></span><i>−</i><span><b>{result.spent===null?'—':format(result.spent)}</b><small>gastas · basal + treino</small></span><i>=</i><span><b>{result.balance===null?'—':format(Math.abs(result.balance))}</b><small>{result.balance===null?'saldo':result.balance<0?'déficit':result.balance>0?'superávit':'saldo'}</small></span></span></Button>
 <Sheet title="Balanço do dia" open={open} close={()=>setOpen(false)}>
  <p className="e-label">{dayLabel(s.selectedDate)}</p>
  <dl className="daily-balance-values">
   <div><dt>Ingerido · registrado</dt><dd>{format(result.ingested)} kcal</dd></div>
   <div><dt>Gasto · basal até agora + treino</dt><dd>{result.spent===null?'Não disponível':`${format(result.spent)} kcal`}</dd></div>
   <div><dt>Saldo · ingerido − gasto</dt><dd>{result.balance===null?'Não disponível':`${result.balance>0?'+':''}${format(result.balance)} kcal`}</dd></div>
  </dl>
  {result.spent===null?<><p className="e-muted">Preencha peso, altura e idade nos dados de base do Perfil para estimar o gasto.</p><Button asChild variant="tool" size="touch" className="e-wide e-outline"><Link to="/perfil" onClick={()=>setOpen(false)}>Abrir Perfil</Link></Button></>:<p className="e-muted">O gasto basal ({format(result.basalDay??0)} kcal no dia) vai subindo com as horas; somado a ele está o gasto líquido em treino e atividades ({format(result.burned)} kcal estimadas, já sem o repouso do período — ele já está no basal). Não é uma medição do gasto real.</p>}
  <p className="e-muted">Meta alimentar: {format(c.profile.calories)} kcal. Meta não é gasto. O saldo usa apenas refeições registradas, sem exemplos.</p>
 </Sheet></>;
}