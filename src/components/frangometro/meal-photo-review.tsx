import { useState } from 'react';
import { ImagePlus, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PhotoPicker } from './photo-picker';

// Uma ou mais fotos da mesma refeição (prato de cima, de lado, a sobremesa). A IA conta cada alimento uma vez.
export function MealPhotoReview({images,busy,max=3,onAnalyze,onRemove,onAdd}:{images:string[];busy:boolean;max?:number;onAnalyze:(hint:string)=>void;onRemove:(index:number)=>void;onAdd?:(files:File[])=>void}) {
 const [hint,setHint]=useState('');
 const [adding,setAdding]=useState(false);
 const many=images.length>1;
 return <section className="meal-photo-review" aria-label={many?'Fotos para analisar':'Foto para analisar'}>
  <div className="meal-photo-grid" data-count={images.length}>{images.map((image,i)=><div className="meal-photo-frame" key={i}><img src={image} alt={many?`Foto ${i+1} da refeição`:'Foto da refeição'}/><Button variant="tool" size="touch" aria-label={many?`Remover foto ${i+1}`:'Remover foto'} disabled={busy} onClick={()=>onRemove(i)}><X/></Button></div>)}</div>
  {onAdd&&images.length<max&&(adding?<PhotoPicker disabled={busy} multiple onSelect={files=>{setAdding(false);onAdd(files);}}/>:<Button variant="tool" size="touch" className="e-outline meal-photo-add" disabled={busy} onClick={()=>setAdding(true)}><ImagePlus/>Adicionar outra foto</Button>)}
  {onAdd&&images.length<max&&!adding&&<p className="meal-photo-tip">Pode mandar até {max} fotos da mesma refeição, como o prato de outro ângulo, a sobremesa ou a bebida. O que aparece em mais de uma foto conta uma vez só.</p>}
  <label className="e-field">Observação (opcional)<textarea rows={2} value={hint} disabled={busy} onChange={e=>setHint(e.target.value)} placeholder="Ex.: sem óleo, porção de 200 g"/></label>
  <Button variant="app" size="touch" className="e-wide" disabled={busy} onClick={()=>onAnalyze(hint.trim())}><Sparkles/>{busy?'Analisando…':many?`Analisar ${images.length} fotos`:'Analisar foto'}</Button>
 </section>;
}
