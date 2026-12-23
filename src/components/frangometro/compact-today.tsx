import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Activity, Check, Droplets, Dumbbell, Moon, Plus, Scale, Smile, Utensils } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from './electric-parts';
import { TodayMeter } from './today-meter';
import type { RaelMoment } from './today-rael';
import { DailyBalance } from './daily-balance';
import { WorkoutSuggestion } from './workout-suggestion';
import { AccountInvite } from './account-invite';

export function CompactToday({open,moment}:{open:(name:string)=>void;moment:RaelMoment}) {
 const [launching,setLaunching]=useState(false);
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
