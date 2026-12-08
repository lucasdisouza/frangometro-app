import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Rael } from './rael-art';
import { useFrango } from './state';
import { noticeSituation, phraseBank, situationPose, type Situation } from './rael-data';
import { useJournal } from './journal-state';
import { moodResponse } from './journal-data';

export function RaelLine({children, situation='greeting',preview=false}:{children?:ReactNode;situation?:Situation;preview?:boolean}) {
 const {notice}=useFrango();
 const journal=useJournal();const latestMood=journal.records.filter(r=>r.kind==='mood').at(-1);
 const [reaction,setReaction]=useState<Situation|null>(null);
 const sequence=useRef(0);
 const [index,setIndex]=useState(0);
 useEffect(()=>{
  const event=noticeSituation(notice); if(!event||preview) return;
  sequence.current+=1; setIndex(sequence.current); setReaction(event);
  const c=setTimeout(()=>{setReaction(null);},3000);
  return()=>{clearTimeout(c);};
 },[notice,preview]);
 const active=reaction??situation;
 const pose=situationPose[active];
 const lines=phraseBank[active];
  const line=active==='mood'&&latestMood?moodResponse(latestMood.text??'',latestMood.tags??[],latestMood.value):lines[index%lines.length];
  return <aside className="e-rael" data-pose={pose} aria-live="polite"><div className="e-rael-stage"><Rael pose={pose} event={reaction?index:0}/></div><div><span className="e-label">RAEL</span><p>{preview?children:reaction||!children?line:children}</p></div></aside>;
}
