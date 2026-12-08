import type { Pose } from './rael-data';
export const meterLevels = [
 { name:'PINTINHO', pose:'pintinho' as Pose, line:'Começou. Meu planejamento ainda está procurando a senha.' },
 { name:'FRANGO', pose:'frango' as Pose, line:'Tem cuidado acontecendo. O sofá pediu direito de resposta.' },
 { name:'GALO ALFA', pose:'galo-alfa' as Pose, line:'Alfa do próprio dia. Meu boné já está insuportável.' },
] as const;
export function clampScore(score:number){return Number.isFinite(score)?Math.round(Math.max(0,Math.min(100,score))):0;}
export function getMeterLevel(score:number,calories=0,target=2100){const value=clampScore(score);return meterLevels[value<40?0:value<80||calories>target*1.1?1:2];}
export function dailyScore(input:{calories:number;calorieGoal:number;protein:number;proteinGoal:number;activityMinutes:number;rest:boolean;water:number;waterGoal:number;meals:number}) {
 const fraction=(v:number,g:number)=>g>0?Math.min(1,Math.max(0,v/g)):0;
 // Calorias: proporcional até a meta; acima, decai — 120% da meta perde cerca de metade, 150% ou mais zera.
 const calorieRatio=input.calorieGoal>0?input.calories/input.calorieGoal:0;
 const calorieFactor=calorieRatio<=1?Math.max(0,calorieRatio):Math.max(0,1-Math.pow((calorieRatio-1)/0.5,0.8));
 // Proteína e água acima da meta não penalizam (a fração trava em 1).
 const parts={Calorias:35*calorieFactor,Proteína:25*fraction(input.protein,input.proteinGoal),Atividade:input.activityMinutes>=20||input.rest?25:0,Água:10*fraction(input.water,input.waterGoal),Refeições:5*fraction(input.meals,3)};
 return {score:clampScore(Object.values(parts).reduce((a,b)=>a+b,0)),parts};
}
export const scorePartGoals={Calorias:35,Proteína:25,Atividade:25,Água:10,Refeições:5} as const;