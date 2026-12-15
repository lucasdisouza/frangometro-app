import { useEffect,useRef,useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { calculateTargets,decimalValue,estimateDisclaimer,syncTargets,targetKeys,targetsDiffer,type Targets } from './personal-target-rules';
import { changedTargets,targetLimits,targetOrigin,targetProblem } from './daily-targets-rules';
import { TargetExplanation } from './personal-targets';

// Metas diárias é tela DERIVADA: objetivo, ritmo e meta de peso vivem só em Dados base.
// Aqui a pessoa vê o resultado do cálculo e, se quiser, sobrescreve um valor à mão
// (override manual explícito, com volta ao calculado). Nunca um segundo "calculada" divergente.
export function DailyTargets({openBase}:{openBase?:()=>void}){
 const c=useComplete();
 const [drafts,setDrafts]=useState<Record<keyof Targets,string>>(()=>Object.fromEntries(targetKeys.map(k=>[k,String(c.profile[k])])) as Record<keyof Targets,string>);
 const [error,setError]=useState('');const [saved,setSaved]=useState(false);
 const hasBase=!!(c.baseData.weight&&c.baseData.height&&c.baseData.age);
 let calc:ReturnType<typeof calculateTargets>|null=null;try{calc=hasBase?calculateTargets(c.baseData):null;}catch{calc=null;}
 const parsed=Object.fromEntries(targetKeys.map(k=>[k,decimalValue(drafts[k])])) as Record<keyof Targets,number|null>;
 const current=Object.fromEntries(targetKeys.map(k=>[k,c.profile[k]])) as Targets;
 const dirty=changedTargets(current,parsed).length>0;
 const synced=useRef(false);
 // Autocorreção: valor não-manual divergente do cálculo (ex.: ritmo mudou em Dados base)
 // sincroniza sozinho ao abrir — a tela nunca mostra "calculada" com número velho.
 useEffect(()=>{
  if(synced.current||!calc)return;synced.current=true;
  const next=syncTargets(calc.targets,current,c.targetManual);
  if(!targetsDiffer(next,current))return;
  c.setProfile({...c.profile,...next});
  c.setTargetHistory(v=>[...v,{at:new Date().toISOString(),targets:next,source:'Sincronizado com Dados base'}]);
  setDrafts(Object.fromEntries(targetKeys.map(k=>[k,String(next[k])])) as Record<keyof Targets,string>);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 function apply(targets:Targets,source:string,all:boolean){
  const next={...targets};if(!all)for(const k of c.targetManual)next[k]=c.profile[k];
  c.setProfile({...c.profile,...next});if(all)c.setTargetManual([]);
  c.setTargetHistory(v=>[...v,{at:new Date().toISOString(),targets:next,source}]);
  setDrafts(Object.fromEntries(targetKeys.map(k=>[k,String(next[k])])) as Record<keyof Targets,string>);setError('');setSaved(true);
 }
 function save(){
  for(const k of targetKeys){const p=targetProblem(k,parsed[k]);if(p){setError(p);return;}}
  const changed=changedTargets(current,parsed);if(!changed.length){setError('');return;}
  const next={...current};for(const k of changed)next[k]=parsed[k] as number;
  c.setProfile({...c.profile,...next});c.setTargetManual(v=>[...new Set([...v,...changed])]);
  c.setTargetHistory(v=>[...v,{at:new Date().toISOString(),targets:next,source:`Meta manual · ${changed.map(k=>targetLimits[k].label).join(', ')}`}]);
  setError('');setSaved(true);
 }
 const obj=c.baseData.objective;
 const paceLabel=obj==='Manter'?'manter o peso':`${obj.toLowerCase()} ${String(c.baseData.pace).replace('.',',')} kg/semana`;
 return <section className="daily-targets">
  {hasBase&&calc
   ? <div className="dt-derived"><p>Objetivo: <strong>{paceLabel}</strong>{c.baseData.targetWeight?<> · meta de peso <strong>{String(c.baseData.targetWeight).replace('.',',')} kg</strong></>:null}</p><p className="dt-note">Objetivo e ritmo são definidos em Dados base. Aqui você só ajusta um valor à mão se quiser — ele passa a valer no lugar do cálculo.</p>{openBase&&<Button variant="tool" size="touch" onClick={openBase}>Editar objetivo e ritmo</Button>}</div>
   : <p className="dt-note">Metas genéricas. Para o app calcular as suas, preencha peso, altura e idade em <button type="button" className="dt-link" onClick={openBase}>Dados base</button>.</p>}
  <div className="dt-grid">{targetKeys.map(k=>{const l=targetLimits[k];const p=targetProblem(k,parsed[k]);const origin=targetOrigin(k,c.targetManual,hasBase);return <label className="e-field" key={k}>{l.label}<span className="dt-input"><input inputMode="decimal" aria-label={l.label} aria-invalid={!!p} value={drafts[k]} onChange={e=>{setDrafts({...drafts,[k]:e.target.value});setSaved(false);}}/><em>{l.unit}</em></span><small data-origin={origin}>{p??`${origin==='manual'?'manual · sobrescreve o cálculo':origin}${k==='water'&&parsed[k]?` · ${(parsed[k]/1000).toLocaleString('pt-BR',{maximumFractionDigits:2})} L`:''}`}</small></label>;})}</div>
  {error&&<p role="alert" className="e-auth-error">{error}</p>}
  <Button variant="app" size="touch" className="e-wide" disabled={!dirty} onClick={save}><Check/>{saved&&!dirty?'Salvo':'Salvar metas'}</Button>
  {hasBase&&calc&&c.targetManual.length>0&&<Button variant="tool" size="touch" className="e-wide" onClick={()=>calc&&apply(calc.targets,'Voltou ao calculado',true)}>Voltar ao calculado (descartar manuais)</Button>}
  <details className="dt-how"><summary>Como é calculada?</summary>{hasBase?<TargetExplanation/>:<p>Sem dados base, usamos metas genéricas (2.100 kcal, 140 g de proteína, 2,5 L de água).</p>}<p className="dt-disclaimer">{estimateDisclaimer}</p></details>
 </section>;
}
