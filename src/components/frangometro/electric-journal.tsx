import { createPortal } from 'react-dom';
import { InfoText } from './info-text';
import { uniqueWorkouts } from './workout-analysis';
import {PeriodInsights} from './period-insights';
import { WeeklySummary } from './weekly-summary';
import { PhotoPicker } from './photo-picker';
import { shrinkImageFile } from './workout-cover';
import { MealScheduleEditor } from './meal-schedule-editor';
import { EvolutionTraining } from './evolution-training';
import { ValueChart } from './value-chart';
import { useJournal } from './journal-state';
import { MealDiary } from './meal-diary';
import { useEffect, useRef, useState } from 'react';
import { PersonalMeals } from './personal-meals';
import { useComplete } from './complete-state';
import { Goals } from './goals-taf';
import { StreaksPanel } from './streaks-panel';
import { ShoppingList } from './shopping-list';
import { PhotoCompare } from './photo-compare';
import { workingVolume } from './complete-data';
import { PersonalMetrics } from './personal-metrics';
import { MoodHistory } from './mood-journal';
import { RecordReports } from './record-reports';
import { Camera, Plus, Ruler, ArrowUpRight, Moon, Check, Search, Utensils, MoreHorizontal, Dumbbell, Smile, List } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Rael } from './rael-art';
import { useFrango } from './state';
import { MacroBars, SectionTitle, Sheet, Tabs, TrendChart } from './electric-parts';
import { activeMealSlots, belongsToSlot } from './meal-schedule';
import { MealFoodEntry } from './meal-food-entry';
import type { MealSlot } from './journal-data';
import { useState as useFoodState } from 'react';
import { dayLabel } from './day-labels';
import { MicronutrientesSheet } from './micronutrientes-sheet';
import { NutrientOriginSheet } from './nutrient-origin-sheet';
import { mealsForDate } from './meal-record-rules';
import { emptyNutrientsNotice, previousDayKey } from './nutrients-empty';
import { dailyWeights, weekChange } from './weight-rules';
export function Food({ addMeal }: { addMeal: () => void }) {
 const s=useFrango();const c=useComplete();const j=useJournal();const [screen,setScreen]=useFoodState('');const [sub,setSub]=useFoodState('Refeições');const [menu,setMenu]=useFoodState(false);const [entry,setEntry]=useFoodState<MealSlot|null>(null);const slots=activeMealSlots(j.slots);
 const [titleHost,setTitleHost]=useFoodState<Element|null>(null);const [microsOpen,setMicrosOpen]=useFoodState(false);const [origin,setOrigin]=useFoodState<{nome:string;key:'calories'|'protein'|'carbs'|'fat'|'fiber';unit:string}|null>(null);
 useEffect(()=>{setTitleHost(document.querySelector('.electric-app[data-page=comer] .e-page-heading>div'));},[]);
 const calories=s.meals.reduce((n,m)=>n+m.calories,0);const format=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:1});
 const emptyDay=s.meals.length===0;const yesterday=previousDayKey(c.today);
 const yesterdayMeals=mealsForDate(s.allMeals.filter(m=>!m.id?.startsWith('demo-')),yesterday,c.today);
 const emptyNotice=emptyDay?emptyNutrientsNotice({selectedDate:s.selectedDate,today:c.today,yesterdayCalories:yesterdayMeals.length?yesterdayMeals.reduce((n,m)=>n+m.calories,0):null}):null;
 const toolbar=<div className="evolution-tabs-row"><Tabs options={['Refeições','Receitas','Plano','Compras']} value={sub} change={setSub}/></div>;
 return <div className="compact-food food-overview">{toolbar}
{sub==='Refeições'?<>
 <div className="food-daily-summary"><button type="button" className="food-summary-hint" onClick={()=>setMicrosOpen(true)}>micronutrientes ›</button><button type="button" className="food-calories-origin" aria-label="Calorias: ver de onde veio" onClick={()=>setOrigin({nome:'Calorias',key:'calories',unit:'kcal'})}><span className="e-label">Calorias</span><strong>{emptyDay?'—':format(calories)} <small>/ {format(c.profile.calories)} kcal</small></strong><progress max={Math.max(1,c.profile.calories)} value={calories} aria-label="Calorias do dia"/></button><div className="food-macro-line">{([{name:'Proteína',key:'protein'},{name:'Carbo',key:'carbs'},{name:'Gordura',key:'fat'},{name:'Fibra',key:'fiber'}] as const).map(({name,key})=><button type="button" key={key} aria-label={`${name}: ver de onde veio`} onClick={()=>setOrigin({nome:name,key,unit:'g'})}><span>{name}</span><strong>{emptyDay?'—':format(s.meals.reduce((n,m)=>n+(m[key]??0),0))}/{format(Math.round(c.profile[key]))}<small>g</small></strong></button>)}</div><p className="food-origin-hint">Toque num nutriente pra ver de onde veio.</p></div>
 {emptyNotice&&<div className="food-empty-notice" role="status"><p>{emptyNotice}</p>{s.selectedDate===c.today&&yesterdayMeals.length>0&&<Button variant="tool" size="touch" className="e-outline" onClick={()=>s.setSelectedDate(yesterday)}>Ver ontem</Button>}</div>}
 <div className="food-meal-list">{slots.map(slot=><div key={slot.id} className="food-meal-line"><Button variant="tool" size="touch" className="food-meal-name" onClick={()=>setScreen(slot.name)}><i className="meal-emoji" aria-hidden="true">{/caf|manh/i.test(slot.name)?"☕":/almo/i.test(slot.name)?"🍝":/lanch/i.test(slot.name)?"🍎":/jant/i.test(slot.name)?"🥗":/ceia|noite/i.test(slot.name)?"🌙":"🍽️"}</i><span><strong>{slot.name}</strong><small>{slot.time}</small></span></Button><span className="food-meal-kcal">{s.meals.some(m=>belongsToSlot(m,slot))?`${format(s.meals.filter(m=>belongsToSlot(m,slot)).reduce((n,m)=>n+m.calories,0))} kcal`:'—'}</span><Button variant="tool" size="touch" aria-label={`Lançar ${slot.name}`} onClick={()=>setEntry(slot)}><Plus/></Button></div>)}</div>
 {!slots.length&&<Button variant="tool" size="touch" onClick={()=>setSub('Plano')}><List/>Plano</Button>}
</>:sub==='Receitas'?<PersonalMeals initialTab="Receitas" inline/>:sub==='Compras'?<ShoppingList/>:<MealScheduleEditor/>}
 <NutrientOriginSheet open={!!origin} close={()=>setOrigin(null)} nome={origin?.nome??''} unit={origin?.unit??'g'} entries={origin?s.meals.map(m=>({label:m.name,sub:[m.detail,m.time].filter(Boolean).join(' · ')||undefined,value:origin.key==='calories'?m.calories:m[origin.key]})):[]}/>
 <MicronutrientesSheet open={microsOpen} close={()=>setMicrosOpen(false)} date={s.selectedDate} items={mealsForDate(s.allMeals.filter(m=>!m.id?.startsWith('demo-')),s.selectedDate,c.today)}/>
 <Sheet title={screen} open={!!screen} close={()=>setScreen('')}><MealDiary/></Sheet>
 <Sheet title={entry?.name??'Refeição'} open={!!entry} close={()=>setEntry(null)}>{entry&&<MealFoodEntry slot={entry} close={()=>setEntry(null)}/>}</Sheet></div>;
}
export function Evolution({ weight }: { weight: () => void }) {
 const c=useComplete();const s=useFrango();const j=useJournal(); const [period,setPeriod]=useState('30 dias');const [view,setView]=useState('Objetivos');const [options,setOptions]=useState(false); const [screen,setScreen]=useState<string|null>(null); const [showAll,setShowAll]=useState(false);
 useEffect(()=>{const go=()=>{if(window.location.hash==='#objetivos')setView('Objetivos');};go();window.addEventListener('hashchange',go);return()=>window.removeEventListener('hashchange',go);},[]);
 const [photoView,setPhotoView]=useState('Frente');const [compare,setCompare]=useState(false);const [photoConsent,setPhotoConsent]=useState(false);
 const photoRefs=useRef<string[]>([]);
 useEffect(()=>()=>{photoRefs.current.forEach(p=>URL.revokeObjectURL(p));},[]);
 const days=Number(period.split(' ')[0]);const photos=c.photos.map(p=>p.src);
 const allDaily=dailyWeights(j.records.filter(r=>r.kind==='weight'));const weights=allDaily.filter(r=>new Date(r.at).getTime()>=Date.now()-days*86400000);
 const trainings=uniqueWorkouts(c.history).filter(w=>w.origin!=='Painel').sort((a,b)=>b.start-a.start);
 const weightRows=showAll?weights:weights.slice(0,5);const trainingRows=showAll?trainings:trainings.slice(0,5);
 const week=weekChange(allDaily);const delta=week?.delta??null;
 return <div className="evolution-overview"><div className="evolution-tabs-row"><Tabs options={['Objetivos','Peso','Medidas','Treinos','Humor','Fotos','Balanço']} value={view} change={v=>{setView(v);setShowAll(false);}}/></div>
 
 {view==='Peso'&&<><div className="evolution-weight-summary"><div><span className="e-label">Peso</span><strong>{s.weight?s.weight.toLocaleString('pt-BR'):'—'} <small>kg</small></strong></div><Button variant="tool" size="touch" aria-label="Registrar peso" onClick={weight}><Plus/></Button></div><div className="evolution-weight-context"><span>{week?`Desde ${dayLabel(week.since,{day:'2-digit',month:'2-digit'})}`:'Semana'} <strong>{delta===null?'Sem comparação':`${delta>0?'+':''}${delta.toLocaleString('pt-BR',{maximumFractionDigits:1})} kg`}</strong></span><span>Meta <strong>{c.baseData.targetWeight?`${c.baseData.targetWeight.toLocaleString('pt-BR')} kg`:'Não definida'}</strong></span></div><Tabs options={['7 dias','30 dias','90 dias']} value={period} change={setPeriod}/>{weights.length===0?<div className="evolution-empty"><div className="evolution-empty-rael"><Rael pose="balanca"/></div><p>Sem peso nesses {days} dias. A balança não morde, só fala a verdade.</p><Button variant="app" size="touch" className="e-wide" onClick={weight}><Plus/>Registrar peso</Button></div>:<div className="evolution-weight-chart"><ValueChart label="Peso" unit="kg" points={weights.map(r=>({at:r.at,value:r.value}))}/></div>}<div className="evolution-recent-weights">{weights.slice(0,3).map(r=><div key={r.id}><strong>{r.value.toLocaleString('pt-BR')} kg</strong><span>{dayLabel(r.at)}</span></div>)}</div><Button variant="tool" size="touch" className="e-wide e-outline" onClick={()=>setScreen('Peso')}>Histórico de peso</Button></>}
 {view==='Medidas'&&<div className="evolution-measures"><PersonalMetrics/></div>}
 {view==='Treinos'&&<><div className="metric-strip"><span>Treinos · 7 dias<strong>{trainings.filter(w=>w.start>=Date.now()-7*86400000).length}</strong></span><span>Volume · 7 dias<strong>{trainings.filter(w=>w.start>=Date.now()-7*86400000).reduce((n,w)=>n+(w.countInVolume===false?0:workingVolume(w.exercises)),0).toLocaleString('pt-BR')} kg</strong></span></div><div className="evolution-recent-workouts">{trainings.slice(0,3).map(w=><div key={w.id}><strong>{w.name}</strong><span>{dayLabel(w.start)} · {Math.round(((w.end??w.start)-w.start)/60000)} min · {workingVolume(w.exercises).toLocaleString('pt-BR')} kg</span></div>)}</div>{!trainings.length&&<div className="evolution-empty"><div className="evolution-empty-rael"><Rael pose="treinando"/></div><p>Nenhum treino ainda. Os pesos esperam, mas não pra sempre.</p></div>}<Button variant="tool" size="touch" className="e-wide e-outline" onClick={()=>setScreen('Treinos')}><Dumbbell/>Evolução por exercício</Button></>}
 
 {view==='Humor'&&<div className="evolution-inline"><MoodHistory/></div>}
 <Sheet title="Histórico de peso" open={screen==='Peso'} close={()=>setScreen(null)}><Tabs options={['7 dias','30 dias','90 dias']} value={period} change={setPeriod}/><ValueChart label="Peso" unit="kg" points={weights.map(r=>({at:r.at,value:r.value}))}/><Button variant="app" size="touch" className="e-wide" onClick={()=>{setScreen(null);weight();}}><Plus/>Registrar peso</Button>{weightRows.map(r=><article className="c-record" key={r.id}><div><h3>{r.value} kg</h3><p>{dayLabel(r.at)}</p></div></article>)}{weights.length>5&&<Button variant="tool" size="touch" className="e-outline e-wide" onClick={()=>setShowAll(v=>!v)}>{showAll?'Ver menos':'Ver todos'}</Button>}</Sheet>
 <Sheet title="Treinos" open={screen==='Treinos'} close={()=>setScreen(null)}><EvolutionTraining/><h3 className="section-space">Últimos treinos</h3>{!trainings.length&&<p className="c-empty">Nenhum treino registrado ainda.</p>}{trainingRows.map(w=><article className="c-record" key={w.id}><div><h3>{w.name}</h3><p>{dayLabel(w.start)} · {Math.round(((w.end??w.start)-w.start)/60000)} min · {workingVolume(w.exercises).toLocaleString('pt-BR')} kg</p></div></article>)}{trainings.length>5&&<Button variant="tool" size="touch" className="e-outline e-wide" onClick={()=>setShowAll(v=>!v)}>{showAll?'Ver menos':'Ver todos'}</Button>}</Sheet>
 {view==='Objetivos'&&<div className="evolution-inline"><Goals/></div>}{view==='Balanço'&&<div className="evolution-inline"><StreaksPanel/><WeeklySummary/><PeriodInsights days={days}/></div>}
 {view==='Fotos'&&<div className="evolution-inline"><section className="e-progress-photos"><div><Camera/><h3>Fotos de progresso</h3><p>Frente, lado, costas. Só seu olhar importa.</p></div><label className="c-checkbox"><input type="checkbox" checked={photoConsent} onChange={e=>setPhotoConsent(e.target.checked)}/>Li o aviso: fotos são sensíveis, opcionais e não são analisadas por IA.</label><label className="e-field">Posição<select value={photoView} onChange={e=>setPhotoView(e.target.value)}>{['Frente','Lado','Costas'].map(v=><option key={v}>{v}</option>)}</select></label><PhotoPicker disabled={!photoConsent} multiple onSelect={files=>{files.forEach(f=>{if(f.size>25*1024*1024){s.setNotice('Escolha uma foto menor que 25 MB.');return;}/* reduzida antes de guardar: uma foto do celular inteira enche o espaço do app */void shrinkImageFile(f,1080).then(src=>c.setPhotos(v=>[...v,{id:crypto.randomUUID(),at:new Date().toISOString(),view:photoView,src}])).catch(()=>s.setNotice('Não consegui abrir essa foto. Tente outra.'));});}}/>{photos.length>0&&<><Button variant="tool" size="touch" onClick={()=>setCompare(v=>!v)}>{compare?'Todas as fotos':'Comparar antes e depois'}</Button>{compare&&<PhotoCompare photos={c.photos}/>}<div className="e-photo-grid" hidden={compare}>{c.photos.map((p,i)=><div key={p.id}><img src={p.src} alt={`${p.view} · foto ${i+1}`}/><InfoText>{p.view} · {dayLabel(p.at)}</InfoText><Button variant="tool" size="touch" onClick={()=>c.setPhotos(c.photos.filter(x=>x.id!==p.id))}>Apagar foto</Button></div>)}</div></>}</section></div>}</div>;
}
