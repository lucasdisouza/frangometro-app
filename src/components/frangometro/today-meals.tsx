import { useState } from 'react';
import { Pencil,Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useJournal } from './journal-state';
import { activeMealSlots } from './meal-schedule';
import type { MealSlot } from './journal-data';
import { Sheet } from './electric-parts';
import { MealScheduleEditor } from './meal-schedule-editor';
import { MealFoodEntry } from './meal-food-entry';

export function TodayMeals() {
 const j=useJournal();const [edit,setEdit]=useState(false);const [slot,setSlot]=useState<MealSlot|null>(null);
 return <section className="today-meals" aria-label="Suas refeições de hoje"><header><h2>Minhas refeições</h2><Button variant="tool" size="touch" aria-label="Editar refeições" title="Editar refeições" onClick={()=>setEdit(true)}><Pencil/></Button></header><div className="today-meal-shortcuts">{activeMealSlots(j.slots).map(meal=><Button variant="tool" size="touch" className="e-outline" key={meal.id} onClick={()=>setSlot(meal)}><span><strong>{meal.name}</strong><small>{meal.time}</small></span><Plus/></Button>)}</div>{!activeMealSlots(j.slots).length&&<Button variant="tool" size="touch" onClick={()=>setEdit(true)}><Plus/>Definir refeições</Button>}<Sheet title="Minhas refeições" open={edit} close={()=>setEdit(false)}><MealScheduleEditor/></Sheet><Sheet title={slot?.name??'Refeição'} open={!!slot} close={()=>setSlot(null)}>{slot&&<MealFoodEntry slot={slot} close={()=>setSlot(null)}/>}</Sheet></section>;
}