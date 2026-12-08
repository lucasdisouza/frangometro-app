import { useRef,useState } from 'react';
import { Camera,ImagePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getDeviceKey } from './gemini-device';
import { useRaelAssistant } from './rael-assistant';
import { EstimatedMeal } from './ai-meal';
import { MealPhotoReview } from './meal-photo-review';
import type { MealEstimateItem } from './rael-ai.types';

export function PhotoPicker({onSelect,disabled=false,multiple=false}:{onSelect:(files:File[])=>void;disabled?:boolean;multiple?:boolean}){
 const camera=useRef<HTMLInputElement>(null);const gallery=useRef<HTMLInputElement>(null);
 function choose(files:FileList|null){if(files)onSelect(Array.from(files));}
 return <div className="photo-picker"><Button variant="tool" size="touch" className="e-outline" disabled={disabled} onClick={()=>camera.current?.click()}><Camera/>Abrir câmera</Button><Button variant="tool" size="touch" className="e-outline" disabled={disabled} onClick={()=>gallery.current?.click()}><ImagePlus/>Escolher da galeria</Button><input ref={camera} hidden type="file" accept="image/*" capture="environment" disabled={disabled} aria-label="Foto pela câmera" onChange={e=>{choose(e.target.files);e.target.value='';}}/><input ref={gallery} hidden type="file" accept="image/*" multiple={multiple} disabled={disabled} aria-label="Foto da galeria" onChange={e=>{choose(e.target.files);e.target.value='';}}/></div>;
}

export function MealPhotoPicker({slotId,onLogged}:{slotId?:string;onLogged?:()=>void}){
 const [preview,setPreview]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [meal,setMeal]=useState<{items:MealEstimateItem[];note:string;confidence:string;stamp:number}|null>(null);

 const ai=useRaelAssistant();
 return <>
  <PhotoPicker onSelect={files=>{const file=files[0];if(!file)return;if(!file.type.startsWith('image/')||file.size>5*1024*1024){setError('Escolha uma imagem de até 5 MB.');return;}setError('');setMeal(null);const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string')setPreview(reader.result);};reader.readAsDataURL(file);}}/>
  <p className="e-muted">A foto é enviada só para estimar os itens. Nada entra no seu diário antes de você tocar em Registrar.</p>
  {error&&<p role="alert">{error}</p>}
  {preview&&<MealPhotoReview key={preview} images={[preview]} busy={busy} onRemove={()=>setPreview('')} onAnalyze={async hint=>{if(!getDeviceKey()){setError('IA desligada. Guarde sua chave própria em Perfil → IA.');return;}setBusy(true);setError('');const result=await ai.estimate(preview,hint||undefined);setBusy(false);if(result.error){setError(result.error);return;}setMeal({items:result.items,note:result.note,confidence:result.confidence,stamp:Date.now()});}}/>}
  {meal&&<EstimatedMeal key={meal.stamp} items={meal.items} note={meal.note} confidence={meal.confidence} slotId={slotId} onLogged={()=>{setMeal(null);setPreview('');onLogged?.();}}/>}
 </>;
}
