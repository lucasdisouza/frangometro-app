import { dateKey } from './training-plan';
import { createContext, useCallback, useContext, useState, useEffect, type ReactNode } from "react";
import { JournalProvider, useJournal } from './journal-state';
import { CompleteProvider } from './complete-state';
import { StravaSyncProvider } from './strava-sync';
import { useLocalState,storagePrefix } from './local-state';
import { useComplete } from './complete-state';
import { exampleMeals } from './display-rules';
import { atForSelectedDay, legacyWeightToSeed } from './weight-rules';
import { mealsForDate,copyMealToDate,reconcileMealRecords } from './meal-record-rules';
import { removeWater, WATER_STEP } from './water-sleep-rules';
import type { MicroSnapshot } from './micronutrientes';

export type Concept = "clube" | "pista" | "caderno";
export type Meal = { id?:string; name: string; detail: string; calories: number; time: string; protein?: number; carbs?: number; fat?: number; fiber?: number; at?:string; slotId?:string; micros?: MicroSnapshot };
export const mealOptions: Meal[] = [
  { name: "Prato feito", detail: "Arroz, feijão, frango e salada", calories: 520, time: "Agora" },
  { name: "Café da manhã", detail: "Pão, ovos e café", calories: 340, time: "Agora" },
  { name: "Lanche", detail: "Iogurte, banana e aveia", calories: 220, time: "Agora" },
];
export function addWater(current: number) { return current + 250; }
// Último peso anotado no diário (pela data do registro); sem nenhum, devolve null.
export function latestWeight(records: { kind: string; at: string; value: number }[]): number | null {
  let best: { time: number; value: number } | null = null;
  for (const r of records) {
    if (r.kind !== 'weight' || !Number.isFinite(r.value) || r.value <= 0) continue;
    const time = Date.parse(r.at);
    if (Number.isFinite(time) && (!best || time >= best.time)) best = { time, value: r.value };
  }
  return best ? best.value : null;
}
export function addMeal(current: Meal[], meal: Meal) { return [...current, meal]; }
type AppState = {
  showExamples:boolean;setShowExamples:(v:boolean)=>void; selectedDate:string; setSelectedDate:(date:string)=>void; allMeals:Meal[]; updateMeal:(meal:Meal)=>void; deleteMeal:(meal:Meal)=>void; copyMeal:(meal:Meal,date:string)=>void;
  clearSession: () => void;
  concept: Concept; setConcept: (v: Concept) => void;
  dark: boolean; setDark: (v: boolean) => void;
  water: number; drink: () => void; unDrink: () => void;
  mood: string;
  meals: Meal[]; logMeal: (v: Meal) => void;
  setMeals: React.Dispatch<React.SetStateAction<Meal[]>>;
  trained: boolean; setTrained: (v: boolean) => void;
  sessionActive: boolean; setSessionActive: (v: boolean) => void;
  weight: number; setWeight: (v: number, at?: string) => void;
  notice: string; noticeAction: { label: string; run: () => void } | null; setNotice: (v: string, action?: { label: string; run: () => void }) => void;
};
const AppContext = createContext<AppState | null>(null);
export function FrangoProvider({ children }: { children: ReactNode }) { return <JournalProvider><CompleteProvider><StravaSyncProvider><FrangoSession>{children}</FrangoSession></StravaSyncProvider></CompleteProvider></JournalProvider>; }
function FrangoSession({ children }: { children: ReactNode }) {
 const journal=useJournal();
 const c=useComplete();const [selectedDate,setSelectedDate]=useState(c.today);const [lastToday,setLastToday]=useState(c.today);if(lastToday!==c.today){setLastToday(c.today);if(selectedDate===lastToday)setSelectedDate(c.today);}
  const [concept, setConcept] = useLocalState<Concept>('concept',"clube");
  const [dark, setDark] = useLocalState('dark',false);
  const [showExamples,setShowExamples]=useLocalState('show-examples',false);
   const [allMeals, setMeals,mealsReady] = useLocalState<Meal[]>('meals',[]);
   useEffect(()=>{if(mealsReady&&allMeals.some(m=>!m.id))setMeals(v=>v.map(m=>m.id?m:{...m,id:crypto.randomUUID()}));},[mealsReady,allMeals,setMeals]);
   // Alinha o espelho das refeições em `records` com `meals` (nunca apaga). Guarda uma cópia do estado anterior uma única vez.
   useEffect(()=>{if(!mealsReady)return;const next=reconcileMealRecords(allMeals,journal.records);if(next===journal.records)return;try{const k=storagePrefix+'backup-refeicoes-2026-11-30';if(localStorage.getItem(k)===null)localStorage.setItem(k,JSON.stringify({meals:allMeals,records:journal.records}));}catch{/* sem espaço: segue sem cópia */}journal.setRecords(v=>reconcileMealRecords(allMeals,v));},[mealsReady,allMeals,journal.records,journal.setRecords]);
   const dated=journal.records.filter(r=>dateKey(r.at)===selectedDate);const water=dated.filter(r=>r.kind==='water').reduce((n,r)=>n+r.value,0);const mood=dated.filter(r=>r.kind==='mood').at(-1)?.name??'Não registrado';
   const recorded=mealsForDate(allMeals.filter(m=>!m.id?.startsWith('demo-')),selectedDate,c.today);
   const meals=showExamples&&recorded.length===0?exampleMeals:recorded;
   const [notice, setNoticeState] = useState("");
   const [noticeAction, setNoticeAction] = useState<{ label: string; run: () => void } | null>(null);
   // Estável (useCallback): o relógio do toast depende desta função e não pode reiniciar a cada render.
   const setNotice = useCallback((v: string, action?: { label: string; run: () => void }) => { setNoticeState(v); setNoticeAction(v && action ? action : null); }, []);
   // Sem espaço no aparelho: avisa em vez de perder o registro calado.
   useEffect(()=>{const onFull=()=>setNotice('O celular ficou sem espaço para o Frangômetro e o último registro pode não ter sido salvo.');window.addEventListener('frango-storage-error',onFull);return()=>window.removeEventListener('frango-storage-error',onFull);},[setNotice]);
   function updateMeal(meal:Meal){setMeals(v=>v.map(m=>m.id===meal.id?meal:m));journal.setRecords(v=>v.map(r=>r.mealId===meal.id?{...r,name:meal.name,value:meal.calories,text:meal.detail,...(meal.slotId?{slotId:meal.slotId}:{}),details:JSON.stringify({protein:meal.protein,carbs:meal.carbs,fat:meal.fat,fiber:meal.fiber,...(meal.micros?{micros:meal.micros}:{})})}:r));}
   function deleteMeal(meal:Meal){const index=allMeals.findIndex(m=>m.id===meal.id);const removed=(index>=0?allMeals[index]:undefined)??meal;const removedRecords=journal.records.map((r,i)=>({r,i})).filter(({r})=>r.mealId===meal.id);setMeals(v=>v.filter(m=>m.id!==meal.id));journal.setRecords(v=>v.filter(r=>r.mealId!==meal.id));if(index<0)return;setNotice(`Alimento apagado: ${removed.detail||removed.name}.`,{label:'Desfazer',run:()=>{setMeals(v=>v.some(m=>m.id===removed.id)?v:[...v.slice(0,Math.min(index<0?v.length:index,v.length)),removed,...v.slice(Math.min(index<0?v.length:index,v.length))]);journal.setRecords(v=>{const next=[...v];for(const {r,i} of removedRecords){if(!next.some(x=>x.id===r.id))next.splice(Math.min(i,next.length),0,r);}return next;});setNotice('Alimento restaurado.');}});}
   function storeMeal(meal:Meal){const id=crypto.randomUUID();const stored={...meal,id,at:meal.at??new Date(`${selectedDate}T${new Date().toTimeString().slice(0,8)}`).toISOString()};setMeals(v=>[...v,stored]);journal.record('meal',stored.name,stored.calories,'kcal',{mealId:id,at:stored.at,...(stored.slotId?{slotId:stored.slotId}:{}),text:stored.detail,details:JSON.stringify({protein:stored.protein??null,carbs:stored.carbs??null,fat:stored.fat??null,fiber:stored.fiber??null,...(stored.micros?{micros:stored.micros}:{})})});}
  const [trained, setTrained] = useLocalState('trained',false);
  const [sessionActive, setSessionActive] = useLocalState('session-active',false);
  const [legacyWeight,setLegacyWeight,legacyReady] = useLocalState('weight',0);
  // Peso único: o diário é a fonte; sem registro, vale o peso confirmado nos dados base. O número legado não é fonte.
  const weight=latestWeight(journal.records)??c.baseData.weight??0;
  // Migração única do legado: sem peso no diário nem nos dados base, o valor antigo vira registro; a chave antiga morre em seguida.
  useEffect(()=>{if(!legacyReady||!journal.recordsReady||!c.baseDataReady||!legacyWeight)return;const seed=legacyWeightToSeed(journal.records,legacyWeight,c.baseData.weight);if(seed!==null)journal.setRecords(v=>v.some(r=>r.kind==='weight')?v:[...v,{id:crypto.randomUUID(),at:new Date().toISOString(),kind:'weight' as const,name:'Peso',value:seed,unit:'kg',source:'registro manual' as const}]);setLegacyWeight(0);},[legacyReady,journal.recordsReady,c.baseDataReady,legacyWeight,journal.records,c.baseData.weight,journal.setRecords,setLegacyWeight]);
    return <AppContext.Provider value={{ showExamples,setShowExamples,selectedDate,setSelectedDate,allMeals,updateMeal,deleteMeal,copyMeal:(meal,date)=>storeMeal(copyMealToDate(meal,date,crypto.randomUUID())),setMeals,clearSession:()=>{setMeals([]);setTrained(false);setSessionActive(false);}, concept, setConcept, dark, setDark, water, drink: () => { journal.record("water","Água",250,"ml",{at:new Date(`${selectedDate}T${new Date().toTimeString().slice(0,8)}`).toISOString()}); setNotice("Água anotada. A garrafa pediu reconhecimento de firma."); }, unDrink: () => { if (water <= 0) return; journal.setRecords(v => removeWater(v, selectedDate, WATER_STEP)); setNotice("Tirei 250 ml. Conta de água honesta."); }, mood, meals, logMeal: meal => {storeMeal(meal);setNotice("Registrado. A geladeira perdeu o argumento."); }, trained, setTrained: v=>{setTrained(v);}, sessionActive, setSessionActive, weight, setWeight:(v,at)=>{journal.record("weight","Peso",v,"kg",{at:at??atForSelectedDay(selectedDate)});}, notice, noticeAction, setNotice }}>{children}</AppContext.Provider>;
}
export function useFrango() {
  const state = useContext(AppContext);
  if (!state) throw new Error("FrangoProvider is required");
  return state;
}