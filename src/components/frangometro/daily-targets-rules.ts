// Limites válidos e origem de cada meta diária (editável pela pessoa).
import { targetKeys,type Targets } from './personal-target-rules';
export const targetLimits:Record<keyof Targets,{min:number;max:number;unit:string;label:string}>={
 calories:{min:800,max:6000,unit:'kcal',label:'Calorias'},
 protein:{min:20,max:400,unit:'g',label:'Proteína'},
 carbs:{min:20,max:800,unit:'g',label:'Carboidrato'},
 fat:{min:10,max:250,unit:'g',label:'Gordura'},
 fiber:{min:5,max:100,unit:'g',label:'Fibra'},
 water:{min:500,max:8000,unit:'ml',label:'Água'},
};
export function targetProblem(key:keyof Targets,value:number|null):string|null{
 const l=targetLimits[key];
 return value===null||!Number.isFinite(value)||value<l.min||value>l.max?`${l.label}: use ${l.min.toLocaleString('pt-BR')} a ${l.max.toLocaleString('pt-BR')} ${l.unit}.`:null;
}
export type TargetOrigin='manual'|'calculada'|'genérica';
export function targetOrigin(key:keyof Targets,manual:(keyof Targets)[],hasBase:boolean):TargetOrigin{return manual.includes(key)?'manual':hasBase?'calculada':'genérica';}
/** Salva só o que mudou; o que a pessoa digitou vira "manual". */
export function changedTargets(current:Targets,drafts:Record<keyof Targets,number|null>){
 const changed:(keyof Targets)[]=[];for(const k of targetKeys){const v=drafts[k];if(v!==null&&v!==current[k])changed.push(k);}return changed;
}
export const objectiveOptions=[{value:'Perder',label:'Perder peso',hint:'Déficit moderado'},{value:'Manter',label:'Manter peso',hint:'Gasto igual ao consumo'},{value:'Ganhar',label:'Ganhar peso',hint:'Superávit moderado'}] as const;
