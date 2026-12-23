import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { Pose } from './rael-data';
import { getRaelImage } from './rael-images';

// Nome da pose para leitor de tela: com acento e sem hífen (o id interno não é texto).
const POSE_WORDS:Record<string,string>={idle:'parado',preguicoso:'preguiçoso',ironico:'irônico',maos:'mãos',agua:'água',balanca:'balança'};
export function poseLabel(pose:string):string{return pose.split('-').map(w=>POSE_WORDS[w]??w).join(' ');}

export function Rael({ pose='idle', event=0, playing=true,src }: {
 src?:string|undefined;pose?:Pose; event?:number; playing?:boolean;
}) {
 const reduced=useReducedMotion();
 const [failedSrc,setFailedSrc]=useState<string|null>(null);
 const requested=src?{src,fallback:false}:getRaelImage(pose);
 const image=failedSrc===requested.src?getRaelImage(pose,true):requested;
 const move=event>0&&playing&&!reduced;
 return <div className="rael-art" data-state={pose} data-fallback={image.fallback}>
  <span className="rael-ground" aria-hidden="true"/>
  <AnimatePresence initial={false} mode="sync">
   <motion.img key={`${pose}-${event}-${image.src}`} src={image.src} alt={`Rael · ${poseLabel(pose)}`} draggable={false}
     loading="lazy" decoding="async" width={800} height={800} onError={()=>setFailedSrc(requested.src)}
    initial={move?{opacity:0,x:-12,y:6,rotate:-2,scale:.98}:false}
    animate={move?{opacity:1,x:[-12,0,0,0],y:[6,-9,2,0],rotate:[-2,1,0,0],scale:[.98,1.015,1,1]}:{opacity:1,x:0,y:0,rotate:0,scale:1}}
    exit={reduced?{opacity:0}:{opacity:0,x:8,y:3}}
     transition={move?{duration:.4,opacity:{duration:.25}}:{duration:.25}}/>
  </AnimatePresence>
 </div>;
}