import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { scheduleRestNotification, syncRestServerPush } from './rest-notify';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { useFrango } from './state';
import { useJournal } from './journal-state';
import { riskSignal } from './journal-data';
import { SupportNotice } from './mood-journal';
export function ActiveWorkoutBanner(){const c=useComplete();const s=useFrango();const [asking,setAsking]=useState(false);if(!c.session)return null;return <div className="active-workout-banner"><span>{asking?'Descartar este treino? As séries não serão salvas.':<>Treino em andamento · {c.session.name}</>}</span>{asking?<span className="active-workout-actions"><Button variant="tool" size="touch" onClick={()=>{c.endSession();s.setSessionActive(false);setAsking(false);s.setNotice('Treino descartado.');}}>Descartar</Button><Button variant="tool" size="touch" onClick={()=>setAsking(false)}>Voltar</Button></span>:<span className="active-workout-actions"><Button asChild variant="tool" size="touch"><Link to="/treino">Retomar</Link></Button><Button variant="tool" size="touch" onClick={()=>setAsking(true)}>Descartar</Button></span>}</div>;}
export function TodayExtras({open}:{open?:(name:string)=>void}){const s=useFrango();const j=useJournal();const [text,setText]=useState('');const moods=j.records.filter(r=>r.kind==='mood');const last=moods.at(-1);const latestWeight=j.records.filter(r=>r.kind==='weight').at(-2);return <section className="today-extras"><div><span className="e-label">PESO · SEM PRESSA</span><h3>{s.weight?`${s.weight} kg`:'Sem peso registrado'}</h3><p>{latestWeight?`Variação desde o último: ${(s.weight-latestWeight.value).toFixed(1)} kg`:'Um registro por semana basta.'}</p><p className="e-muted">Média do humor registrado: {moods.length?(moods.reduce((n,r)=>n+r.value,0)/moods.length).toFixed(1):'—'} / 5</p></div><div><label className="e-field">O que rolou hoje? · opcional<textarea value={text} onChange={e=>setText(e.target.value)} placeholder="Seu relato, sem palestra."/></label><Button variant="tool" size="touch" className="e-outline" onClick={()=>{j.record('note','Relato do dia',0,'texto',{text});setText('');s.setNotice('Relato guardado neste navegador.');}}>Guardar relato</Button>{riskSignal(text,last?.value)&&<SupportNotice/>}</div><div className="action-row"><Button variant="tool" size="touch" onClick={()=>open?open('Treino feito'):s.setNotice('Use o botão Treino feito para anotar.')}>Já treinei</Button><Button asChild variant="tool" size="touch"><Link to="/treino">Vou treinar</Link></Button><Button variant="tool" size="touch" onClick={()=>s.setNotice('Hoje não rolou. O sofá fez uma proposta convincente.')}>Hoje não</Button></div></section>;}

// Faixa fixa em todas as telas fora do Treino enquanto há treino em andamento (e descanso correndo).
// Dá para arrastar para cima ou para baixo; a posição fica salva neste aparelho e nunca sai da tela.
const PILL_KEY='frangometro:pill-top';
const clampTop=(top:number,height:number)=>Math.min(Math.max(top,56),Math.max(56,window.innerHeight-height-8));
export function WorkoutPill(){
 const c=useComplete();const [now,setNow]=useState(()=>Date.now());
 const [top,setTop]=useState<number|null>(null);const drag=useRef<{y:number;start:number;moved:boolean}|null>(null);const ref=useRef<HTMLAnchorElement|null>(null);
 useEffect(()=>{try{const saved=Number(localStorage.getItem(PILL_KEY));if(Number.isFinite(saved)&&saved>0)setTop(saved);}catch{/* sem armazenamento */}},[]);
 useEffect(()=>{const fit=()=>setTop(t=>t===null?t:clampTop(t,ref.current?.offsetHeight??56));window.addEventListener('resize',fit);return()=>window.removeEventListener('resize',fit);},[]);
 useEffect(()=>{if(!c.session)return;setNow(Date.now());const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t);},[c.session]);
 useEffect(()=>{if(!c.session)return undefined;syncRestServerPush(c.restUntil);return scheduleRestNotification(c.restUntil,{sound:c.sound,vibration:c.vibration});},[c.session,c.restUntil,c.sound,c.vibration]);
 if(!c.session)return null;
 const min=Math.max(0,Math.floor((now-c.session.start)/60000));const rest=Math.max(0,Math.ceil((c.restUntil-now)/1000));
 const down=(e:RPointerEvent<HTMLAnchorElement>)=>{const r=e.currentTarget.getBoundingClientRect();drag.current={y:e.clientY,start:r.top,moved:false};e.currentTarget.setPointerCapture(e.pointerId);};
 const move=(e:RPointerEvent<HTMLAnchorElement>)=>{const d=drag.current;if(!d)return;const dy=e.clientY-d.y;if(!d.moved&&Math.abs(dy)<8)return;d.moved=true;setTop(clampTop(d.start+dy,e.currentTarget.offsetHeight));};
 const up=()=>{const d=drag.current;if(d?.moved&&top!==null){try{localStorage.setItem(PILL_KEY,String(Math.round(top)));}catch{/* sem armazenamento */}}};
 return <Link ref={ref} to="/treino" draggable={false} onDragStart={e=>e.preventDefault()} className="workout-pill" data-moved={top!==null} style={top!==null?{top,bottom:'auto'}:undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={e=>{if(drag.current?.moved)e.preventDefault();drag.current=null;}} aria-label={`Treino em andamento: ${c.session.name}. Voltar ao treino. Arraste para mover.`}><i aria-hidden="true"/><span><strong>{c.session.name}</strong><small>{rest>0?`Descanso ${Math.floor(rest/60)}:${String(rest%60).padStart(2,'0')}`:`Em andamento · ${min} min`}</small></span><b>Voltar</b></Link>;
}
