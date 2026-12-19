import { useState } from 'react';
import { RaelEmpty } from './rael-empty';
import { LiquidHeart } from './animacoes';
import { Frown, Meh, Smile, Heart, Laugh, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFrango } from './state';
import { useJournal } from './journal-state';
import { moodLabels, moodResponse, riskSignal, validMood } from './journal-data';
import { RaelLine } from './rael';
import { atForSelectedDay } from './weight-rules';
export const moodIcons=[Frown,Meh,Smile,Heart,Laugh];
export function SupportNotice(){return <section className="c-support" role="note"><h3>Você merece apoio.</h3><p>Se estiver em sofrimento, converse com alguém de confiança e procure ajuda profissional.</p><p><a href="tel:188">CVV · 188</a> — gratuito, 24 horas. <a href="https://cvv.org.br" target="_blank" rel="noreferrer">cvv.org.br</a></p><p>Em emergência ou perigo imediato, ligue <a href="tel:192">SAMU · 192</a> ou procure um serviço de urgência.</p></section>;}
export function MoodPicker({close}:{close:()=>void}) {
 const s=useFrango();const j=useJournal();const [level,setLevel]=useState(0);const [text,setText]=useState('');const [tags,setTags]=useState<string[]>([]);
 function save(value:number){if(!validMood(value))return;const response=moodResponse(text,tags,value);j.record('mood',moodLabels[value-1]??'Humor',value,'nível',{text,tags,at:atForSelectedDay(s.selectedDate)});s.setNotice(`Humor anotado. ${response}`);close();}
 return <><div className="c-mood-levels">{moodLabels.map((name,i)=>{const Icon=moodIcons[i]??Smile;return <Button key={name} variant="tool" size="touch" aria-label={`${i+1} · ${name}`} aria-pressed={level===i+1} onClick={()=>setLevel(i+1)}>{i===3?<LiquidHeart active={level===4}/>:<Icon/>}<span>{i+1}</span></Button>;})}</div><p className="e-muted" aria-live="polite">{level?moodLabels[level-1]:'Toque num rosto para escolher. Nada é salvo até você apertar Salvar.'}</p><label className="e-field">Anotação · opcional<textarea value={text} placeholder="Seu dia, sem precisar editar o sentimento." onChange={e=>setText(e.target.value)}/></label><div className="e-personalities" role="group" aria-label="Tags opcionais">{['sono','trabalho','TPM','treino','social'].map(tag=><Button key={tag} variant="tool" size="touch" aria-pressed={tags.includes(tag)} onClick={()=>setTags(v=>v.includes(tag)?v.filter(t=>t!==tag):[...v,tag])}>{tag}</Button>)}</div>{riskSignal(text,level||3)&&<SupportNotice/>}<Button variant="app" size="touch" className="e-wide" disabled={!level} onClick={()=>save(level)}><Check/>Salvar</Button></>;
}
export function MoodHistory() {
 const j=useJournal();const s=useFrango();const [query,setQuery]=useState('');const moods=j.records.filter(r=>r.kind==='mood'&&`${r.name} ${r.text??''} ${(r.tags??[]).join(' ')}`.toLowerCase().includes(query.toLowerCase()));
 return <><label className="e-search">Buscar no diário de humor<input value={query} placeholder="Texto, sentimento ou tag" onChange={e=>setQuery(e.target.value)}/></label>{moods.slice().reverse().map(r=><article className="c-record c-mood-record" key={r.id}><div><span className="e-label">{new Date(r.at).toLocaleString('pt-BR')}</span><h3>{r.value}/5 · {r.name}</h3>{r.text&&<p className="c-free-text">{r.text}</p>}<small>{r.tags?.join(' · ')||'Sem tags'}</small>{riskSignal(r.text??'',r.value)?<SupportNotice/>:<RaelLine preview>{moodResponse(r.text??'',r.tags??[],r.value)}</RaelLine>}</div></article>)}{!moods.length&&(query||j.records.some(r=>r.kind==='mood')?<p className="c-empty">Nenhum registro de humor para esta busca.</p>:<RaelEmpty image="pensativo"><p>Nenhum registro de humor ainda. Quando você contar como foi o dia, ele aparece aqui.</p></RaelEmpty>)}</>;
}