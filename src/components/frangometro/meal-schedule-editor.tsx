import { useState } from 'react';
import { DndContext,PointerSensor,KeyboardSensor,TouchSensor,useSensor,useSensors,closestCenter } from '@dnd-kit/core';
import { SortableContext,useSortable,verticalListSortingStrategy,sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical,Eye,EyeOff,Pencil,Trash2,Plus,RotateCcw,ChevronUp,ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from './electric-parts';
import { useJournal } from './journal-state';
import { useFrango } from './state';
import type { MealSlot } from './journal-data';
import { moveMealSlot,slotHasRecords,resetMealSlots } from './meal-schedule';

function SlotCard({slot,edit,hide,remove}:{slot:MealSlot;edit:()=>void;hide:()=>void;remove:()=>void}) {
 const drag=useSortable({id:slot.id});
 return <article ref={drag.setNodeRef} className="meal-slot-card" data-hidden={slot.hidden??false} style={{transform:CSS.Transform.toString(drag.transform),transition:drag.transition}}>
  <Button ref={drag.setActivatorNodeRef} variant="tool" size="touch" className="meal-drag" aria-label={`Reordenar ${slot.name}`} title="Reordenar refeição" {...drag.attributes} {...drag.listeners}><GripVertical/></Button>
  <div className="meal-slot-name"><h3>{slot.name}</h3><p>{slot.time}{slot.hidden?' · Oculta':''}</p></div>
  <div className="meal-slot-tools"><Button variant="tool" size="touch" aria-label={`${slot.hidden?'Mostrar':'Ocultar'} ${slot.name}`} title={slot.hidden?'Mostrar':'Ocultar'} onClick={hide}>{slot.hidden?<EyeOff/>:<Eye/>}</Button><Button variant="tool" size="touch" aria-label={`Renomear ${slot.name}`} title="Renomear e ajustar horário" onClick={edit}><Pencil/></Button><Button variant="tool" size="touch" aria-label={`Remover ${slot.name}`} title="Remover refeição" onClick={remove}><Trash2/></Button></div>
 </article>;
}
export function MealScheduleEditor() {
 const j=useJournal();const s=useFrango();const [editing,setEditing]=useState<MealSlot|null>(null);const [confirm,setConfirm]=useState<MealSlot|'reset'|null>(null);const [group,setGroup]=useState(0);const pages=Math.max(1,Math.ceil(j.slots.length/5));const currentGroup=Math.min(group,pages-1);
 const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:8}}),useSensor(TouchSensor,{activationConstraint:{delay:200,tolerance:8}}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
 const hasRecords=(slot:MealSlot)=>slotHasRecords(slot,s.meals,j.records);
 function save() {if(!editing?.name.trim())return;const slot={...editing,name:editing.name.trim()};const previous=j.slots.find(v=>v.id===slot.id);
  // Link pre-existing name-only entries before renaming so their meal membership survives.
  if(previous)s.setMeals(v=>v.map(m=>!m.slotId&&m.name===previous.name?{...m,slotId:slot.id}:m));
  j.setSlots(previous?j.slots.map(v=>v.id===slot.id?slot:v):[...j.slots,slot]);setEditing(null);
 }
 return <div className="meal-schedule-editor"><DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({active,over})=>{if(over)j.setSlots(moveMealSlot(j.slots,String(active.id),String(over.id)));}}><SortableContext items={j.slots.map(v=>v.id)} strategy={verticalListSortingStrategy}>{j.slots.slice(currentGroup*5,currentGroup*5+5).map(slot=><SlotCard key={slot.id} slot={slot} edit={()=>setEditing({...slot})} hide={()=>j.setSlots(j.slots.map(v=>v.id===slot.id?{...v,hidden:!v.hidden}:v))} remove={()=>setConfirm(slot)}/>)}</SortableContext></DndContext>
 {pages>1&&<div className="meal-group-switch"><Button variant="tool" size="touch" aria-label="Refeições anteriores" disabled={currentGroup===0} onClick={()=>setGroup(currentGroup-1)}><ChevronUp/></Button><span>{currentGroup+1} / {pages}</span><Button variant="tool" size="touch" aria-label="Outras refeições" disabled={currentGroup===pages-1} onClick={()=>setGroup(currentGroup+1)}><ChevronDown/></Button></div>}
 {!j.slots.length&&<p className="c-empty">Nenhuma refeição definida.</p>}
 <Button variant="tool" size="touch" className="e-wide e-outline" onClick={()=>setConfirm('reset')}><RotateCcw/>Voltar ao padrão</Button>
 <div className="meal-schedule-footer"><Button variant="app" size="touch" className="e-wide" onClick={()=>setEditing({id:crypto.randomUUID(),name:'',time:'12:00'})}><Plus/>Nova refeição</Button></div>
 <Sheet className="meal-slot-edit-sheet" title={editing&&j.slots.some(v=>v.id===editing.id)?'Editar refeição':'Nova refeição'} open={!!editing} close={()=>setEditing(null)}>{editing&&<form onSubmit={e=>{e.preventDefault();save();}}><label className="e-field">Nome<input required maxLength={60} placeholder="Pré-treino" value={editing.name} onChange={e=>setEditing({...editing,name:e.target.value})}/></label><div className="meal-suggestions">{['Café da manhã','Lanche da manhã','Almoço','Lanche da tarde','Pré-treino','Pós-treino','Jantar','Ceia'].map(name=><Button variant="tool" size="touch" className="e-outline" key={name} onClick={()=>setEditing({...editing,name})}>{name}</Button>)}</div><label className="e-field">Horário<input required type="time" value={editing.time} onChange={e=>setEditing({...editing,time:e.target.value})}/></label><Button variant="app" size="touch" className="e-wide" type="submit">Salvar</Button><Button variant="tool" size="touch" className="e-wide" onClick={()=>setEditing(null)}>Cancelar</Button></form>}</Sheet>
 <Sheet title="Confirmar alteração" open={!!confirm} close={()=>setConfirm(null)}>{confirm&&<><p>{confirm==='reset'?'Voltar para Café da manhã, Almoço e Jantar? Refeições extras com registros serão ocultadas.':hasRecords(confirm)?`${confirm.name} tem registros. Você pode ocultar a refeição sem perder os dados.`:`Remover ${confirm.name}?`}</p><Button variant="app" size="touch" className="e-wide" onClick={()=>{if(confirm==='reset')j.setSlots(resetMealSlots(j.slots,hasRecords));else j.setSlots(hasRecords(confirm)?j.slots.map(v=>v.id===confirm.id?{...v,hidden:true}:v):j.slots.filter(v=>v.id!==confirm.id));setConfirm(null);}}>{confirm==='reset'?'Voltar ao padrão':hasRecords(confirm)?'Ocultar refeição':'Remover refeição'}</Button><Button variant="tool" size="touch" className="e-wide" onClick={()=>setConfirm(null)}>Cancelar</Button></>}</Sheet>
 </div>;
}