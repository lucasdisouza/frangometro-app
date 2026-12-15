import type { RaelAnswer,QuestionVisit } from './rael-interaction-rules';
import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { JournalRecord, MealSlot, SavedPlate, Metric, RecordKind } from './journal-data';
import { useLocalState } from './local-state';
import { deviceConsentKey,deviceAccepted } from './display-rules';
import { termsVersion } from './test-release';
import { defaultMealSlots } from './meal-schedule';
import { repairSleepRecords } from './data-repair';

type JournalState = {
 raelAnswers:RaelAnswer[];setRaelAnswers:React.Dispatch<React.SetStateAction<RaelAnswer[]>>;raelVisits:QuestionVisit[];setRaelVisits:React.Dispatch<React.SetStateAction<QuestionVisit[]>>;raelReady:boolean;
 records: JournalRecord[]; recordsReady: boolean; setRecords:React.Dispatch<React.SetStateAction<JournalRecord[]>>; record: (kind: RecordKind, name: string, value: number, unit: string, extra?: Partial<Pick<JournalRecord,'text'|'tags'|'details'|'slotId'|'mealId'|'at'>>) => void;
 slots: MealSlot[]; setSlots: (v: MealSlot[])=>void;
 plates: SavedPlate[]; setPlates: (v: SavedPlate[])=>void;
 metrics: Metric[]; setMetrics: (v: Metric[])=>void;
 consent: boolean; consentReady:boolean; setConsent: (v:boolean)=>void; clear: ()=>void;
};
const Context=createContext<JournalState|null>(null);
// Aceite lembrado também na memória da aba: se o navegador bloquear o armazenamento (ex.: prévia embutida), o aviso não volta a cada troca de aba.
let sessionAccepted='';
function storedConsent(){try{if(localStorage.getItem(deviceConsentKey)===termsVersion)return true;}catch{/* storage blocked */}try{if(sessionStorage.getItem(deviceConsentKey)===termsVersion)return true;}catch{/* storage blocked */}return sessionAccepted===termsVersion;}
export function JournalProvider({children}:{children:ReactNode}) {
 const [raelAnswers,setRaelAnswers,answersReady]=useLocalState<RaelAnswer[]>('rael-answers',[]);const [raelVisits,setRaelVisits,visitsReady]=useLocalState<QuestionVisit[]>('rael-visits',[]);
 const [records,setRecords,recordsReady]=useLocalState<JournalRecord[]>('records',[]);
 useEffect(()=>{if(records!==repairSleepRecords(records))setRecords(v=>repairSleepRecords(v));},[records,setRecords]);
 const [slots,setSlots]=useLocalState<MealSlot[]>('slots',defaultMealSlots);
 const [plates,setPlates]=useLocalState<SavedPlate[]>('plates',[]);const [metrics,setMetrics]=useLocalState<Metric[]>('metrics',[]);const [consent,setConsent,consentReady]=useLocalState('consent',false);
  const [deviceConsent,setDeviceConsent]=useState(false);const [deviceReady,setDeviceReady]=useState(false);
 useEffect(()=>{setDeviceConsent(storedConsent());setDeviceReady(true);},[]);
 const record: JournalState['record']=(kind,name,value,unit,extra={})=>{if(!Number.isFinite(value))return;setRecords(v=>[...v,{id:crypto.randomUUID(),at:new Date().toISOString(),kind,name,value,unit,source:'registro manual',...extra}]);};
 return <Context.Provider value={{raelAnswers,setRaelAnswers,raelVisits,setRaelVisits,raelReady:answersReady&&visitsReady,records,recordsReady,setRecords,record,slots,setSlots,plates,setPlates,metrics,setMetrics,consent:deviceConsent,consentReady:deviceReady&&consentReady,setConsent:(value)=>{sessionAccepted=value?termsVersion:'';try{sessionStorage.setItem(deviceConsentKey,value?termsVersion:'');}catch{/* storage blocked */}setDeviceConsent(value);try{localStorage.setItem(deviceConsentKey,value?termsVersion:'');localStorage.setItem('frangometro:v2:consent',JSON.stringify(value));setDeviceConsent(value);}catch{/* effect reports storage failures */}setConsent(value);},clear:()=>{setRaelAnswers([]);setRaelVisits([]);setRecords([]);setSlots([]);setPlates([]);setMetrics([]);}}}>{children}</Context.Provider>;
}
export function useJournal(){const value=useContext(Context);if(!value)throw new Error('JournalProvider is required');return value;}