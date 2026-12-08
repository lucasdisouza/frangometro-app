export function hatchPhase(step:number){const index=Math.max(0,Math.min(4,Math.floor(step)));const files=['ovo-1-inteiro','ovo-2-rachadura-1','ovo-3-rachadura-2','ovo-3-rachadura-2','ovo-4-nasceu'];return {index,born:index===4,stage:['Ovo inteiro','Primeira rachadura','Segunda rachadura','Segunda rachadura','Pintinho nasceu'][index],artAvailable:true,src:`/rael/${files[index]}.webp`};}
export function blinkInterval(random:number){return 4000+Math.max(0,Math.min(1,random))*3000;}
export const blinkFrames=[0,1,2,1,0] as const;
