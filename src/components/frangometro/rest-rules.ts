export const MAX_REST_SECONDS = 3600;
export function restSeconds(value:string):number|null {
 if(!/^\d+$/.test(value.trim()))return null;
 const seconds=Number(value);
 return Number.isSafeInteger(seconds)&&seconds>=0&&seconds<=MAX_REST_SECONDS?seconds:null;
}
/** Beeps played when the rest ends: start/length in seconds, about 4 s in total. */
export const restEndBeeps:{start:number;length:number;frequency:number}[]=[0,0.6,1.2,2.0,2.6,3.2].map((start,i)=>({start,length:i%3===2?0.7:0.35,frequency:i%3===2?1175:880}));
export const restEndSoundSeconds=Math.max(...restEndBeeps.map(b=>b.start+b.length));
/** Vibration pattern in ms (vibrate, pause, …), about 3 s in total. */
export const restEndVibration=[700,300,700,300,1200];
export const restEndVibrationMs=restEndVibration.reduce((n,v)=>n+v,0);
