import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Activity, Check, ChevronRight, Droplets, Dumbbell, Moon, Plus, Scale, Smile, Utensils } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from './electric-parts';
import { TodayMeter } from './today-meter';
import { useFrango } from './state';
import { useComplete } from './complete-state';
import type { RaelMoment } from './today-rael';
import { DailyBalance } from './daily-balance';
import { WorkoutSuggestion } from './workout-suggestion';
import { AccountInvite } from './account-invite';

export function CompactToday({open,moment}:{open:(name:string)=>void;moment:RaelMoment}) {
 const s=useFrango();const c=useComplete();const [launching,setLaunching]=useState(false);
 const calories=s.meals.reduce((n,m)=>n+m.calories,0);
 const protein=s.meals.reduce((n,m)=>n+(m.protein??0),0);
 const format=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
 const rows=[{name:'Calorias',value:calories,goal:c.profile.calories,unit:'kcal',kind:'calories'}, {name:'Proteína',value:protein,goal:c.profile.protein,unit:'g',kind:'protein'}, {name:'Água',value:s.water/1000,goal:c.profile.water/1000,unit:'L',kind:'water'}];
 const carbs=s.meals.reduce((n,m)=>n+(m.carbs??0),0);const fat=s.meals.reduce((n,m)=>n+(m.fat??0),0);const macros=[{name:'PROT',value:protein,goal:c.profile.protein,kind:'protein'},{name:'CARB',value:carbs,goal:c.profile.carbs,kind:'carbs'},{name:'GORD',value:fat,goal:c.profile.fat,kind:'fat'},{name:'FIBRA',value:s.meals.reduce((n,m)=>n+(m.fiber??0),0),goal:c.profile.fiber,kind:'fiber'}];
 const launch=(name:string)=>{setLaunching(false);open(name);};
 return <div className="compact-today today-overview">
  <TodayMeter moment={moment} compact open={open}/>
  <DailyBalance/>
  <WorkoutSuggestion/>
  <AccountInvite/>
  <Button variant="app" size="touch" className="today-primary" aria-label="Lançar registro" title="Lançar registro" onClick={()=>setLaunching(true)}><Plus aria-hidden="true"/><span>Registrar</span></Button>
  <Sheet title="Lançar" className="today-launch-sheet" open={launching} close={()=>setLaunching(false)}><div className="today-launch-list">
   <Button variant="tool" size="touch" onClick={()=>launch('Refeição rápida')}><Utensils/>Refeição</Button>
   <Button variant="tool" size="touch" onClick={()=>launch('Água')}><Droplets/>Água</Button>
   <Button asChild variant="tool" size="touch"><Link to="/treino" onClick={()=>setLaunching(false)}><Dumbbell/>Treino</Link></Button>
   {[{name:'Peso',Icon:Scale},{name:'Sono',Icon:Moon},{name:'Humor',Icon:Smile},{name:'Atividade',Icon:Activity},{name:'Treino feito',Icon:Check}].map(({name,Icon})=><Button key={name} variant="tool" size="touch" onClick={()=>launch(name)}><Icon/>{name}</Button>)}
  </div></Sheet>
 </div>;
}
