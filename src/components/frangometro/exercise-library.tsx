import { useEffect,useState, useMemo } from 'react';
import { Plus,Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { exercises,estimatedRM,type Exercise } from './complete-data';
import { useComplete } from './complete-state';
import { Sheet } from './electric-parts';
import { ExerciseProgress } from './exercise-progress';
import { curatedExerciseImages } from './curated-exercise-images';
import { EXERCISE_SEARCH_ALIASES, SEARCH_SYNONYMS } from './exercise-search-aliases';
// Fotos do Free Exercise DB (domínio público) vêm do repositório público: no
// catálogo elas aparecem como "Pasta/0.jpg" ou achatadas como "Pasta-0.jpg";
// as duas formas apontam para exercises/Pasta/0.jpg na fonte. Servir de lá
// evita depender de public/exercises no deploy (pasta que já subiu vazia e
// quebrou todas as imagens em produção). As curadas (Gemini) vão embutidas
// em curated-exercise-images.ts, sem depender de pasta pública.
const curatedImages=curatedExerciseImages;
export function exerciseImageUrl(file:string|undefined):string|null{if(!file)return null;if(curatedImages[file])return curatedImages[file];const path=file.includes('/')?file:file.replace(/-(\d+)\.jpg$/,'/$1.jpg');return `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${path}`;}
const imageUrl=exerciseImageUrl;
/** Se a fonte falhar, tenta a cópia local de public/exercises uma única vez. */
const fallbackLocal=(file:string|undefined)=>(e:{currentTarget:HTMLImageElement})=>{const img=e.currentTarget;const local=file?`/exercises/${file.split('/').pop()}`:null;if(local&&!img.src.endsWith(local)){img.src=local;}else{img.style.visibility='hidden';}};
const fold=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/** Todas as palavras da busca precisam aparecer (em qualquer ordem) no nome em português ou inglês, músculos, grupo ou equipamento. */
/** Um nome aparece uma vez só na lista: o catálogo vem antes dos próprios; os repetidos continuam valendo no histórico pelo id. */
export function uniqueByName<T extends {nome:string}>(list:T[]):T[]{const seen=new Set<string>();return list.filter(e=>{const k=fold(e.nome).replace(/\s+/g,' ').trim();if(seen.has(k))return false;seen.add(k);return true;});}
const STOP=new Set(['a','o','e','de','da','do','na','no','em','com','para','the','with']);
const SYN=new Map<string,string[]>();for(const g of SEARCH_SYNONYMS)for(const w of g)SYN.set(fold(w),g.map(fold));
// Índice de busca pré-calculado por exercício: digitar não renormaliza os 982 nomes a cada tecla.
const hayCache=new WeakMap<Exercise,string>();
const hayOf=(e:Exercise)=>{let hay=hayCache.get(e);if(hay===undefined){hay=fold(`${e.nome} ${e.nome_en??''} ${e.musculos} ${e.grupo_muscular} ${e.equipamento} ${EXERCISE_SEARCH_ALIASES[e.id]??''}`);hayCache.set(e,hay);}return hay;};
export function matchesExercise(e:Exercise,query:string){const hay=hayOf(e);const words=fold(query).split(/[^a-z0-9]+/).filter(w=>w&&!STOP.has(w));return words.every(w=>(SYN.get(w)??[w]).some(s=>hay.includes(s)));}
export function ExerciseThumb({exercise}:{exercise:Exercise|undefined}) {const thumb=imageUrl(exercise?.imagens?.[0]);return thumb?<img className="hv-thumb" src={thumb} alt="" loading="lazy" decoding="async" width={48} height={48} draggable={false} onError={fallbackLocal(exercise?.imagens?.[0])}/>:<span className="hv-thumb hv-thumb-empty" aria-hidden="true">{(exercise?.nome??'?').slice(0,1)}</span>;}
export function ExerciseImage({exercise}:{exercise:Exercise|undefined}) {
 const [frame,setFrame]=useState(0);const [play,setPlay]=useState(false);
 useEffect(()=>{if(!play||!exercise?.imagens?.length||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const t=setInterval(()=>setFrame(f=>f+1),900);return()=>clearInterval(t);},[play,exercise]);
 const file=exercise?.imagens?.[frame%(exercise?.imagens?.length||1)];const src=imageUrl(file);
 return src?<div className="exercise-media"><img key={src} src={src} alt={`${exercise?.nome} · posição ${frame% (exercise?.imagens?.length||1)+1}`} loading="lazy" decoding="async" width={320} height={320} onError={fallbackLocal(file)}/>{(exercise?.imagens?.length??0)>1&&<Button variant="tool" size="touch" onClick={()=>setPlay(v=>!v)}>{play?'Pausar execução':'Ver execução'}</Button>}</div>:<p className="exercise-no-image">Sem ilustração para este exercício.</p>;
}
export function ExerciseLibrary({onSelect}:{onSelect?:(exercise:Exercise)=>void}) {
 const c=useComplete();const [query,setQuery]=useState('');const [group,setGroup]=useState('Todos');const [equipment,setEquipment]=useState('Todos');const [detail,setDetail]=useState<Exercise|null>(null);const [limit,setLimit]=useState(24);
 const library=useMemo(()=>uniqueByName([...exercises,...c.customExercises]),[c.customExercises]);const groups=useMemo(()=>[...new Set(library.map(e=>e.grupo_muscular))].sort((a,b)=>a.localeCompare(b,'pt-BR')),[library]);const equipments=useMemo(()=>[...new Set(library.map(e=>e.equipamento))].sort((a,b)=>a.localeCompare(b,'pt-BR')),[library]);const list=useMemo(()=>library.filter(e=>matchesExercise(e,query)&&(group==='Todos'||e.grupo_muscular===group)&&(equipment==='Todos'||e.equipamento===equipment)),[library,query,group,equipment]);
 return <><div className="library-filters"><label className="e-field">Buscar nos {library.length} exercícios<input value={query} placeholder="Nome, músculo ou equipamento" onChange={e=>{setQuery(e.target.value);setLimit(24);}}/></label><label className="e-field">Grupo muscular<select value={group} onChange={e=>setGroup(e.target.value)}><option>Todos</option>{groups.map(g=><option key={g}>{g}</option>)}</select></label><label className="e-field">Equipamento<select value={equipment} onChange={e=>setEquipment(e.target.value)}><option>Todos</option>{equipments.map(g=><option key={g}>{g}</option>)}</select></label></div><p className="e-muted">{list.length} resultados de {library.length} exercícios.</p><div className="exercise-list">{list.slice(0,limit).map(e=><Button variant="tool" size="touch" className="e-library-row" key={e.id} onClick={()=>onSelect?onSelect(e):setDetail(e)}><ExerciseThumb exercise={e}/><span><strong>{e.nome}</strong><small>{e.grupo_muscular} · {e.equipamento}</small></span>{onSelect?<Plus/>:<Search/>}</Button>)}</div>{list.length>limit&&<Button variant="tool" size="touch" className="e-wide e-outline" onClick={()=>setLimit(v=>v+24)}>Mostrar mais</Button>}
 <Sheet title={detail?.nome??'Exercício'} open={!!detail} close={()=>setDetail(null)}>{detail&&<><ExerciseImage exercise={detail}/><p className="e-muted">{detail.musculos} · {detail.equipamento}{detail.nome_en?` · ${detail.nome_en}`:''}</p>{detail.como_fazer.length>0?<><h3>Como fazer</h3><ol className="exercise-steps">{detail.como_fazer.map((step,i)=><li key={i}>{step}</li>)}</ol></>:<p className="e-muted">Passo a passo em português ainda não escrito para este exercício. Siga as fotos de início e fim do movimento.</p>}{detail.dica&&<p className="e-muted"><strong>Dica:</strong> {detail.dica}</p>}{detail.erro_comum&&<p className="e-muted"><strong>Evite:</strong> {detail.erro_comum}</p>}{detail.tipo==='carga'?<ExerciseProgress id={detail.id} weighted={detail.equipamento!=='Peso corporal'}/>:<p className="e-muted">Recordes de carga e 1RM não se aplicam a exercícios por tempo ou cardio.</p>}</>}</Sheet></>;
}