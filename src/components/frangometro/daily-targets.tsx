import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { calculateTargets,decimalValue,estimateDisclaimer,targetKeys,type BaseData,type Targets } from './personal-target-rules';
import { changedTargets,objectiveOptions,targetLimits,targetOrigin,targetProblem } from './daily-targets-rules';
import { TargetExplanation } from './personal-targets';

export function DailyTargets({openBase}:{openBase?:()=>void}){
 const c=useComplete();
 const [drafts,setDrafts]=useState<Record<keyof Targets,string>>(()=>Object.fromEntries(targetKeys.map(k=>[k,String(c.profile[k])])) as Record<keyof Targets,string>);
 const [error,setError]=useState('');const [saved,setSaved]=useState(false);
 const hasBase=!!(c.baseData.weight&&c.baseData.height&&c.baseData.age);
 let calc:ReturnType<typeof calculateTargets>|null=null;try{calc=hasBase?calculateTargets(c.baseData):null;}catch{calc=null;}
 const parsed=Object.fromEntries(targetKeys.map(k=>[k,decimalValue(drafts[k])])) as Record<keyof Targets,number|null>;
 const current=Object.fromEntries(targetKeys.map(k=>[k,c.profile[k]])) as Targets;
 const dirty=changedTargets(current,parsed).length>0;
 function setObjective(objective:BaseData['objective']){c.setBaseData({...c.baseData,objective});c.setProfile({...c.profile,goal:objective});setSaved(false);}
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
 const differs=!!calc&&targetKeys.some(k=>calc&&calc.targets[k]!==c.profile[k]);
 return <section className="daily-targets">
  <fieldset className="dt-objective"><legend className="e-label">Objetivo</legend><div role="radiogroup" aria-label="Objetivo" className="dt-options">{objectiveOptions.map(o=><button type="button" role="radio" aria-checked={obj===o.value} data-active={obj===o.value} key={o.value} onClick={()=>setObjective(o.value)}><strong>{o.label}</strong><span>{o.hint}</span></button>)}</div></fieldset>
  {!hasBase&&<p className="dt-note">Metas genéricas. Para o app calcular as suas, preencha peso, altura e idade em <button type="button" className="dt-link" onClick={openBase}>Dados base</button>.</p>}
  {hasBase&&calc&&differs&&<div className="dt-recalc"><p>Pelos seus dados e o objetivo <strong>{obj.toLowerCase()}</strong>, o cálculo dá <strong>{calc.targets.calories.toLocaleString('pt-BR')} kcal</strong> e <strong>{calc.targets.protein} g</strong> de proteína.</p><Button variant="tool" size="touch" onClick={()=>calc&&apply(calc.targets,'Recalculado pelo objetivo',false)}>Recalcular{c.targetManual.length?' (mantém as manuais)':''}</Button>{c.targetManual.length>0&&<Button variant="tool" size="touch" onClick={()=>calc&&apply(calc.targets,'Recalculado, manuais descartadas',true)}>Descartar manuais</Button>}</div>}
  <div className="dt-grid">{targetKeys.map(k=>{const l=targetLimits[k];const p=targetProblem(k,parsed[k]);const origin=targetOrigin(k,c.targetManual,hasBase);return <label className="e-field" key={k}>{l.label}<span className="dt-input"><input inputMode="decimal" aria-label={l.label} aria-invalid={!!p} value={drafts[k]} onChange={e=>{setDrafts({...drafts,[k]:e.target.value});setSaved(false);}}/><em>{l.unit}</em></span><small data-origin={origin}>{p??`${origin}${k==='water'&&parsed[k]?` · ${(parsed[k]/1000).toLocaleString('pt-BR',{maximumFractionDigits:2})} L`:''}`}</small></label>;})}</div>
  {error&&<p role="alert" className="e-auth-error">{error}</p>}
  <Button variant="app" size="touch" className="e-wide" disabled={!dirty} onClick={save}><Check/>{saved&&!dirty?'Salvo':'Salvar metas'}</Button>
  <details className="dt-how"><summary>Como é calculada?</summary>{hasBase?<TargetExplanation/>:<p>Sem dados base, usamos metas genéricas (2.100 kcal, 140 g de proteína, 2,5 L de água).</p>}<p className="dt-disclaimer">{estimateDisclaimer}</p></details>
 </section>;
}
