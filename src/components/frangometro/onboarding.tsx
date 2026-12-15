import { InfoText } from './info-text';
import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { useRef } from 'react';
import { suppliedRaelImages } from './rael-images';
import { Button } from '@/components/ui/button';
import { GeminiSettings, useGeminiKey } from './gemini-settings';
import { getDeviceKey } from './gemini-device';
import { useLocalState } from './local-state';
import { emptyBase } from './personal-target-rules';
import { initialNumbers, knownName, mergeBase, nextScreen, normalizeDraft, numberProblem, prevScreen, skipOutcome, visibleFlow, type OnboardingDraft, type OnboardingScreen } from './onboarding-draft-rules';
import { TargetExplanation } from './personal-targets';
import { useComplete } from './complete-state';
import { useFrango } from './state';
import { OnboardingHatch } from './onboarding-hatch';
import { useJournal } from './journal-state';
import { Sheet } from './electric-parts';
import { activityFactors, decimalValue, measureProblem, measureFieldKey, profileMeasureLabel, syncTargets, targetKeys, type BaseData, type Targets } from './personal-target-rules';
import { onboardingData, onboardingTargets, targetProblem } from './onboarding-form-rules';
import { OnboardingRoutines } from './onboarding-routines';
import { ScheduleEditor } from './schedule-editor';
import { useCloud } from './cloud-provider';
import { Mail } from 'lucide-react';

const onboardingMeasureFields=[{name:'Braço',sides:['Esquerdo','Direito'] as const,fem:false},{name:'Coxa',sides:['Esquerdo','Direito'] as const,fem:true},{name:'Panturrilha',sides:['Esquerdo','Direito'] as const,fem:true},{name:'Cintura',sides:['Sem lado'] as const,fem:false},{name:'Quadril',sides:['Sem lado'] as const,fem:false},{name:'Peito',sides:['Sem lado'] as const,fem:false}];
const resumeKey='frangometro:v2:onboarding-resume';
function GoogleMark(){return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;}
const raelSay=suppliedRaelImages['levantando-halter'];
function HoldCommit({onDone}:{onDone:()=>void}){const t=useRef<number|undefined>(undefined);const [hold,setHold]=useState(false);const stop=()=>{window.clearTimeout(t.current);setHold(false);};return <button type="button" className="ob-hold" data-hold={hold} aria-label="Segurar para se comprometer" onPointerDown={()=>{setHold(true);t.current=window.setTimeout(()=>{setHold(false);onDone();},1000);}} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onClick={e=>{if(e.detail===0)onDone();}}><span className="ob-hold-ring"/><img src={suppliedRaelImages['galo-alfa']} alt="" width={120} height={120} draggable={false}/></button>;}
export function OnboardingQuestions({standalone=false}:{standalone?:boolean}) {
 const c=useComplete();const s=useFrango();const j=useJournal();const cloud=useCloud();
 const [storedDraft,setStoredDraft,draftReady]=useLocalState<OnboardingDraft|null>('onboarding-draft',null);
 const draft=normalizeDraft(storedDraft);const aiKey=useGeminiKey();
 const [hydrated,setHydrated]=useState(false);const interacted=useRef(false);const finished=useRef(false);
 const [key,setKey]=useState<OnboardingScreen>('splash');const [name,setName]=useState('');
 const [review,setReview]=useState(false);const [dismissed,setDismissed]=useState(false);const [activation,setActivation]=useState(false);
 const [data,setData]=useState<BaseData>(emptyBase);const [numbers,setNumbers]=useState({weight:'',height:'',age:'',targetWeight:''});
 const [mvals,setMvals]=useState<Record<string,string>>({});const [metasConfirmed,setMetasConfirmed]=useState(false);
 const [answered,setAnswered]=useState({objective:false,formula:false,activity:false});
 const [error,setError]=useState('');const [targets,setTargets]=useState<Targets|null>(null);const [adjust,setAdjust]=useState(false);
 const agendaCommit=useRef<(() => boolean)|null>(null);
 // Motivos/registro/fim de semana vivem no documento sincronizado (uso real: Perfil, Rael, modo de lançar refeição).
 const motivos=c.extras.motivos;const registro=c.extras.registro;const fds=c.extras.fds;
 const setMotivos=(v:string[])=>c.setExtras({...c.extras,motivos:v});
 const setRegistro=(v:string)=>c.setExtras({...c.extras,registro:v});
 const setFds=(v:string)=>c.setExtras({...c.extras,fds:v});
 const known=knownName(c.profile.name,cloud.accountName)||draft?.name||'';
 const flow=visibleFlow({hasName:!!known,hasAiKey:aiKey});
 const draftNow=():OnboardingDraft=>({screen:key,name:name||known,extras:c.extras,objective:answered.objective?data.objective:'',formula:answered.formula?data.formula:'',activity:answered.activity?data.activity:'',numbers,mvals,metasConfirmed});
 // Hidrata uma vez do rascunho guardado (ou dos dados base salvos): recarregar retoma, nunca abre em branco.
 useEffect(()=>{
  if(hydrated||!draftReady||!c.onboardingReady||!c.baseDataReady)return;
  const d=draft;const base=mergeBase(c.baseData,d);
  setData(base);setNumbers(initialNumbers(c.baseData,d,s.weight||null));setMvals(d?.mvals??{});
  setName(d?.name||knownName(c.profile.name,cloud.accountName));setMetasConfirmed(d?.metasConfirmed??c.onboarded);
  setAnswered({objective:!!d?.objective,formula:!!d?.formula,activity:!!d?.activity});
  let screen:OnboardingScreen=d?.screen??'splash';
  try{if(cloud.email&&sessionStorage.getItem(resumeKey)){sessionStorage.removeItem(resumeKey);if(screen==='splash'||screen==='conta')screen='motivos';}}catch{}
  const visible=visibleFlow({hasName:!!(knownName(c.profile.name,cloud.accountName)||d?.name),hasAiKey:!!getDeviceKey()});
  if(!visible.includes(screen))screen=visible.find(k=>k==='motivos')??visible[0]!;
  setKey(screen);setHydrated(true);
 },[hydrated,draftReady,c.onboardingReady,c.baseDataReady]);
 // Persiste cada resposta no rascunho sincronizado.
 useEffect(()=>{
  if(!hydrated||finished.current)return;
  const next=draftNow();
  if(JSON.stringify(next)!==JSON.stringify(storedDraft))setStoredDraft(next);
 });
 const contaSkipped=useRef(false);
 useEffect(()=>{if(hydrated&&key==='conta'&&cloud.email&&cloud.syncState!=='buscando'&&!contaSkipped.current){contaSkipped.current=true;const next=nextScreen(flow,'conta');if(next)setKey(next);}},[hydrated,key,cloud.email,cloud.syncState]);
 useEffect(()=>{if(key==='metas'&&!targets){try{setTargets(onboardingTargets(data).targets);}catch{/* volta para os números ao avançar */}}},[key,targets,data]);
 const done=()=>{finished.current=true;if(known&&(!c.profile.name||c.profile.name==='você'))c.setProfile({...c.profile,name:known});c.setOnboarded(true);setStoredDraft(null);setDismissed(true);setReview(false);};
 // Pular/X/fora antes das metas: fecha por agora e retoma depois, sem concluir para sempre.
 const skip=()=>{interacted.current=true;if(skipOutcome(draftNow())==='concluir'){done();return;}setStoredDraft(draftNow());setDismissed(true);};
 const advance=()=>{
  interacted.current=true;setError('');
  if(key==='peso'||key==='altura'||key==='idade'||key==='meta'){const field=key==='peso'?'weight':key==='altura'?'height':key==='idade'?'age':'targetWeight';const problem=numberProblem(field,numbers[field]);if(problem){setError(problem);return;}}
  if(key==='meta'){const parsed=onboardingData(data,numbers);if(!parsed.success){setError(parsed.error.issues[0]?.message??'Preencha peso, altura e idade ou configure depois.');return;}setData(parsed.data);}
  if(key==='medida'){for(const field of onboardingMeasureFields.flatMap(g=>g.sides.map(sd=>({name:g.name,side:sd})))){const text=mvals[measureFieldKey(field)]??'';if(!text.trim())continue;const value=decimalValue(text);const label=profileMeasureLabel(field);const issue=value===null?'Confira a medida em centímetros, tipo 32.':measureProblem(label,value);if(issue){setError(issue);return;}}try{setTargets(onboardingTargets(data).targets);}catch{setError('Confira peso, altura e idade antes das metas.');setKey('peso');return;}}
  if(key==='metas'){if(!targets)return;const problem=targetProblem(targets);if(problem){setError(problem);return;}const calc=onboardingTargets(data).targets;const changed=(['calories','protein','water'] as const).filter(k=>targets[k]!==calc[k]);const current=Object.fromEntries(targetKeys.map(k=>[k,c.profile[k]])) as Targets;const final=syncTargets({...calc,...Object.fromEntries(changed.map(k=>[k,targets[k]]))},current,c.targetManual.filter(k=>!changed.includes(k as never)));const manual=[...new Set([...c.targetManual,...changed])];c.setBaseData(data);c.setProfile({...c.profile,...final,name:known||c.profile.name,age:data.age??0,height:data.height??0,activity:data.activity,goal:data.objective});c.setTargetManual(manual);c.setTargetHistory(v=>[...v,{at:new Date().toISOString(),targets:final,source:changed.length?'Metas iniciais ajustadas':'Cálculo confirmado'}]);if(data.weight!==null&&data.weight!==s.weight)s.setWeight(data.weight,new Date().toISOString());const measures=onboardingMeasureFields.flatMap(g=>g.sides.map(sd=>({name:g.name,side:sd}))).flatMap(field=>{const value=decimalValue(mvals[measureFieldKey(field)]??'');return value===null?[]:[{name:field.name,side:field.side,value}];});const next=[...j.metrics];for(const item of measures){let metric=next.find(m=>m.name===item.name&&m.side===item.side);if(!metric){metric={id:crypto.randomUUID(),name:item.name,side:item.side,unit:'cm',period:'Semanal',reminder:false};next.push(metric);}j.record('metric',profileMeasureLabel({name:item.name,side:item.side}),item.value,'cm',{details:metric.id});}j.setMetrics(next);setMetasConfirmed(true);}
  if(key==='nome'){const clean=name.trim().replace(/\s+/g,' ');if(!clean){setError('Escreva como o Rael pode te chamar.');return;}setName(clean.slice(0,40));c.setProfile({...c.profile,name:clean.slice(0,40)});}
  if(key==='agenda'&&agendaCommit.current&&!agendaCommit.current()){setError('Escolha um treino em pelo menos um dia, ou toque em Depois para montar a semana mais tarde.');return;}
  const next=nextScreen(flow,key);
  if(next)setKey(next);else done();
 };

 const card=(label:string,emoji:string,active:boolean,onClick:()=>void,multi=false,hint?:string)=><button key={label} type="button" role={multi?'checkbox':'radio'} aria-checked={active} className="ob-card" data-active={active} onClick={onClick}><span className="ob-emoji" aria-hidden="true">{emoji}</span><span className="ob-label">{label}{hint&&<small className="ob-hint">{hint}</small>}</span><i className="ob-mark" data-multi={multi}/></button>;
 const choose=(values:string[],value:string,change:(v:string)=>void,emojis:string[]=[])=><div className="ob-cards" role="radiogroup">{values.map((v,i)=>card(v,emojis[i]??'🐥',v===value,()=>change(v)))}</div>;
 const toggle=(list:string[],v:string,set:(x:string[])=>void)=>set(list.includes(v)?list.filter(x=>x!==v):[...list,v]);
 const numberField=(field:'weight'|'height'|'age'|'targetWeight',unit:string)=><label className="ob-number"><input autoFocus inputMode={field==='age'?'numeric':'decimal'} value={numbers[field]} onChange={e=>setNumbers({...numbers,[field]:e.target.value})} aria-label={unit}/><span className="ob-unit">{unit}</span></label>;
 const hero=(img:boolean=true)=>img?<img className="ob-hero-img" src={raelSay} alt="" width={160} height={160} draggable={false}/>:null;
 const screens:Record<string,{title:string;sub?:string;body:React.ReactNode;cta?:string;need?:boolean;center?:boolean;scroll?:boolean}>={
  conta:{title:cloud.email?'Você já entrou.':'Entre para não perder nada.',sub:cloud.email?`Conta: ${cloud.email}`:'Com conta, suas respostas e registros ficam salvos e vão junto para qualquer aparelho. Se você já tem conta, suas respostas voltam sozinhas. Dá para usar sem, e entrar depois.',center:!cloud.email,...(cloud.email?{cta:'Próximo'}:{}),body:cloud.email?<>{hero()}</>:<div className="ob-cards"><Button variant="tool" size="touch" className="e-google e-wide" onClick={()=>{try{sessionStorage.setItem('frango-next','/onboarding');sessionStorage.setItem(resumeKey,'1');}catch{}void cloud.signInWithGoogle();}}><GoogleMark/><span>Continuar com Google</span></Button><Button variant="app" size="touch" className="e-wide" asChild><Link to="/auth" search={{next:'/onboarding'}} onClick={()=>{try{sessionStorage.setItem(resumeKey,'1');}catch{}}}><Mail aria-hidden="true"/>Entrar ou criar conta com e-mail</Link></Button></div>},
  splash:{title:'Bem-vindo à granja.',sub:'Eu sou o Rael. Vou te cobrar. Com carinho. Mais ou menos.',center:true,cta:'Bora!',body:<>{hero()}</>},
  nome:{title:'Como o Rael te chama?',sub:'Seu nome ou apelido. Aparece no app.',body:<label className="ob-name"><input autoFocus autoComplete="given-name" maxLength={40} value={name} onChange={e=>{setName(e.target.value);setError('');}} onKeyDown={e=>{if(e.key==='Enter')advance();}} aria-label="Seu nome" placeholder="Seu nome"/></label>},
  motivos:{title:'O que mais te traz pra granja?',sub:'Seu objetivo (perder, manter ou ganhar) você escolhe já já. Aqui é o resto. Pode marcar mais de um.',need:motivos.length>0,body:<div className="ob-cards">{([['Quero comer melhor','🥗'],['Quero criar rotina de treino','🏃'],['Cansei de planilha e app complicado','😤'],['Outro motivo','💬']] as [string,string][]).map(([l,e])=>card(l,e,motivos.includes(l),()=>toggle(motivos,l,setMotivos),true))}</div>},
  sanfona:{title:'Dieta radical vira sanfona.',sub:'Você perde, volta e ainda ganha de brinde. Aqui a regra é constância, não sofrimento.',center:true,cta:'Faz sentido',body:<svg className="ob-chart" viewBox="0 0 320 150" role="img" aria-label="Dieta radical sobe e desce; constância desce devagar"><path d="M10 40 C40 130 60 130 85 60 C110 20 120 20 140 100 C160 140 175 100 200 45 C225 10 235 30 250 90 C265 120 285 60 310 20" fill="none" stroke="#ff5a00" strokeWidth="5" strokeLinecap="round"/><path d="M10 40 C90 70 170 100 310 112" fill="none" stroke="var(--primary)" strokeWidth="6" strokeLinecap="round"/><text x="200" y="14" className="ob-chart-t" fill="#ff5a00">dieta radical</text><text x="170" y="142" className="ob-chart-t" fill="var(--primary)">constância</text></svg>},
  obj:{title:'Qual é o seu objetivo?',body:choose(['Perder','Manter','Ganhar'],answered.objective?data.objective:'',v=>{setAnswered(a=>({...a,objective:true}));setData({...data,objective:v as BaseData['objective']});},['🔥','⚖️','💪'])},
  numeros:{title:'Agora os números.',sub:'Sem mentir pro Rael. Pode ser aproximado, dá pra ajustar depois.',center:true,cta:'Vamos',body:<>{hero()}</>},
  peso:{title:'Qual é o seu peso atual?',sub:'Um chute honesto serve.',body:numberField('weight','kg')},
  altura:{title:'E a sua altura?',body:numberField('height','cm')},
  idade:{title:'Quantos anos você tem?',body:numberField('age','anos')},
  meta:{title:'Qual peso você quer bater?',sub:'Opcional. Pode deixar em branco.',body:numberField('targetWeight','kg')},
  formula:{title:'Como estimamos seu gasto?',sub:'É só a fórmula de cálculo, não é sobre seu gênero.',body:choose(['Feminina','Masculina','Média das duas','Prefiro não informar'],answered.formula?data.formula:'',v=>{setAnswered(a=>({...a,formula:true}));setData({...data,formula:v as BaseData['formula']});},['👩','👨','🤝','🙈'])},
  atividade:{title:'Quanto você se exercita?',sub:'Média da semana inteira, contando academia e outros treinos. Não é só o dia de hoje.',body:<div className="ob-cards" role="radiogroup">{Object.keys(activityFactors).map((v,i)=>card(v,['🛋️','🚶','🏃','🏋️','🔥'][i]??'🐥',answered.activity&&v===data.activity,()=>{setAnswered(a=>({...a,activity:true}));setData({...data,activity:v as BaseData['activity']});},false,({'Sedentário':'Quase nenhum exercício na semana','Leve':'Exercício 1 a 3 dias por semana','Moderado':'Exercício 3 a 5 dias por semana','Intenso':'Exercício 6 a 7 dias por semana','Muito intenso':'Treino pesado todo dia ou trabalho braçal'} as Record<string,string>)[v]))}</div>},
  registro:{title:'Como você prefere registrar?',need:!!registro,body:choose(['Tirando foto com IA','Digitando cada alimento','Um pouco de cada'],registro,setRegistro,['📸','✍️','⚡'])},
  fds:{title:'Você come mais no fim de semana?',sub:'Sem julgamento. O Rael só anota.',need:!!fds,body:<div className="ob-duo" role="radiogroup">{([['Sim','😅'],['Não','😇']] as [string,string][]).map(([l,e])=><button key={l} type="button" role="radio" aria-checked={fds===l} className="ob-card ob-big" data-active={fds===l} onClick={()=>setFds(l)}><span className="ob-emoji" aria-hidden="true">{e}</span><span className="ob-label">{l}</span></button>)}</div>},
  medida:{title:'Quer anotar suas medidas?',sub:'Opcional, em centímetros. Só preencha o que quiser.',body:<div className="ob-measures">{onboardingMeasureFields.map(group=>{const two=group.sides.length===2;return <div key={group.name} className="ob-measure-row" data-two={two}><span className="ob-measure-name">{group.name}</span><div className="ob-measure-inputs">{group.sides.map(sd=>{const key=measureFieldKey({name:group.name,side:sd});return <label key={key} className="ob-measure-field"><span>{sd==='Esquerdo'?(group.fem?'Esquerda':'Esquerdo'):sd==='Direito'?(group.fem?'Direita':'Direito'):'cm'}</span><input inputMode="decimal" aria-label={profileMeasureLabel({name:group.name,side:sd})+' (cm)'} placeholder={sd==="Esquerdo"?(group.fem?"Esquerda":"Esquerdo"):sd==="Direito"?(group.fem?"Direita":"Direito"):"cm"} value={mvals[key]??''} onChange={e=>{setMvals({...mvals,[key]:e.target.value});setError('');}}/></label>;})}</div></div>;})}</div>},
  metas:{title:'Seu plano está pronto!',body:targets?<><InfoText>Estimativas gerais, não uma prescrição. Confirme para substituir suas metas atuais.</InfoText>{(['calories','protein','water'] as const).map(key=><label className="onboarding-target" key={key}><span>{{calories:'Calorias · kcal',protein:'Proteína · g',water:'Água · ml'}[key]}</span>{adjust?<input type="number" min="0" value={targets[key]} onChange={e=>setTargets({...targets,[key]:Number(e.target.value)})}/>:<strong>{targets[key].toLocaleString('pt-BR')}</strong>}<small>Antes: {c.profile[key]}</small></label>)}<Button variant="tool" size="touch" className="e-outline" onClick={()=>setAdjust(v=>!v)}>{adjust?'Concluir ajuste':'Ajustar'}</Button>{onboardingTargets(data).warnings.map(w=><p key={w} role="alert">{w}</p>)}</>:null},
  treino:{title:'Suas rotinas',sub:'Crie quantas quiser ou traga do Hevy. Dá para mudar depois em Treino.',scroll:true,body:<OnboardingRoutines/>},
  agenda:{title:'Quando você treina?',sub:'Por dia da semana ou em sequência (A, B, C). Dá para mudar depois em Treino.',scroll:true,body:<ScheduleEditor commitRef={agendaCommit}/>} ,
  compromisso:{title:'Eu vou registrar o que como.',sub:'Até o que dá vergonha. Segure o Rael pra se comprometer.',center:true,body:<HoldCommit onDone={advance}/>},
  ia:{title:'Ligar a IA grátis',body:<><InfoText>Sua chave individual do Google fica neste aparelho. Sem chave, os registros continuam funcionando.</InfoText></>}
 };
 const cur=screens[key] as NonNullable<(typeof screens)[string]>;const pos=Math.max(0,flow.indexOf(key));
 const goBack=()=>{setError('');const prev=prevScreen(flow,key);if(prev)setKey(prev);};
 const footer=<div className="onboarding-footer">{error&&<p role="alert" className="e-auth-error">{error}</p>}{key==='ia'?<><Button variant="app" size="touch" className="e-wide" onClick={()=>setActivation(true)}>Ligar a IA grátis</Button><Button variant="tool" size="touch" onClick={done}>Agora não</Button></>:key==='compromisso'?<Button variant="app" size="touch" className="e-wide" onClick={advance}>Eu vou registrar</Button>:<Button variant="app" size="touch" className="e-wide" disabled={cur.need===false} onClick={advance}>{cur.cta??(key==='metas'?'Está bom':key==='treino'?(c.routines.length?'Próximo':'Depois'):key==='conta'?'Seguir sem conta':'Próximo')}</Button>}</div>;
 const body=<div className="onboarding-wizard ob-screen" data-center={!!cur.center}><div className="ob-top">{pos>0?<Button variant="tool" size="touch" aria-label="Voltar uma pergunta" className="onboarding-back ob-back" onClick={goBack}><ChevronLeft aria-hidden="true"/></Button>:<span className="ob-back"/>}<div className="ob-progress" role="progressbar" aria-label={`Progresso: passo ${pos+1} de ${flow.length}`} aria-valuemin={0} aria-valuemax={flow.length-1} aria-valuenow={pos}><i style={{width:`${Math.round(pos/(flow.length-1)*100)}%`}}/></div><button type="button" className="ob-skip" onClick={skip}>{metasConfirmed?'Pular':'Depois'}</button></div><div className="ob-main"><h2 className="ob-title">{cur.title}</h2>{cur.sub&&<p className="ob-sub">{cur.sub}</p>}<div className="onboarding-question ob-body" data-scroll={!!cur.scroll}>{cur.body}</div></div>{footer}</div>;
 const activationSheet=<Sheet title="Ligar a IA grátis" open={activation} close={()=>{setActivation(false);if(getDeviceKey())done();else skip();}}><GeminiSettings onDone={()=>{setActivation(false);done();}}/></Sheet>;
 if(standalone){
  if(!hydrated)return <main className="e-main onboarding-page"><p className="e-muted">Um instante…</p></main>;
  if(c.onboarded&&!review)return <main className="e-main onboarding-page"><h1>Seu começo</h1><Button variant="app" size="touch" className="e-wide" onClick={()=>{finished.current=false;setReview(true);setDismissed(false);setData(mergeBase(c.baseData,null));setNumbers(initialNumbers(c.baseData,null,s.weight||null));setAnswered({objective:true,formula:true,activity:true});setMetasConfirmed(true);setTargets(null);setKey('motivos');}}>Revisar perguntas</Button><Button asChild variant="tool" size="touch" className="e-wide"><Link to="/">Ir para Hoje</Link></Button><details><summary>Como suas metas foram calculadas</summary><TargetExplanation/></details>{activationSheet}</main>;
  if(dismissed&&!c.onboarded)return <main className="e-main onboarding-page"><h1>Guardado, sem pressa.</h1><p className="e-muted">Suas respostas ficaram salvas{cloud.email?' na sua conta':' neste aparelho'}. Volte quando quiser: continua de onde parou.</p><Button variant="app" size="touch" className="e-wide" onClick={()=>setDismissed(false)}>Continuar de onde parei</Button><Button asChild variant="tool" size="touch" className="e-wide"><Link to="/">Ir para Hoje</Link></Button>{activationSheet}</main>;
  return <main className="e-main onboarding-page">{body}{activationSheet}</main>;
 }
 return <><Sheet title="Seu começo" className="onboarding-sheet" open={hydrated&&j.consentReady&&!!j.consent&&c.onboardingReady&&cloud.syncState!=='buscando'&&!dismissed&&!c.onboarded} close={skip}>{body}</Sheet>{activationSheet}</>;
}
