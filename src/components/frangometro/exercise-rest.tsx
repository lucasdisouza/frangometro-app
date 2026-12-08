import {useEffect,useState} from 'react';
import {Timer} from 'lucide-react';
import {restSeconds} from './rest-rules';
export function ExerciseRest({value,onChange,label}:{value:number;onChange:(seconds:number)=>void;label:string}){
 const [draft,setDraft]=useState(String(value));
 useEffect(()=>setDraft(String(value)),[value]);
 const valid=restSeconds(draft);
 return <label className="e-field exercise-rest"><span><Timer size={18}/>Descanso · segundos</span><input type="text" inputMode="numeric" aria-label={label} aria-invalid={valid===null} value={draft} onFocus={e=>e.currentTarget.select()} onChange={e=>{const text=e.target.value;setDraft(text);const seconds=restSeconds(text);if(seconds!==null)onChange(seconds);}} onBlur={()=>{if(valid===null)setDraft(String(value));}}/><small className="e-muted">{value===0?'Sem descanso automático':`${Math.floor(value/60)} min ${value%60} s`}</small></label>;
}