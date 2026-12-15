import type { Pose } from './rael-data';
export const meterLevels = [
 { name:'PINTINHO', pose:'pintinho' as Pose, line:'Começou. Meu planejamento ainda está procurando a senha.' },
 { name:'FRANGO', pose:'frango' as Pose, line:'Tem cuidado acontecendo. O sofá pediu direito de resposta.' },
 { name:'GALO ALFA', pose:'galo-alfa' as Pose, line:'Alfa do próprio dia. Meu boné já está insuportável.' },
] as const;
export function clampScore(score:number){return Number.isFinite(score)?Math.round(Math.max(0,Math.min(100,score))):0;}
export function getMeterLevel(score:number,calories=0,target=2100){const value=clampScore(score);return meterLevels[value<40?0:value<80||calories>target*1.1?1:2];}
/** Crédito de treino na meta do dia: metade do gasto líquido vira meta, rotulado — não é "comer tudo de volta". */
export const TRAINING_CREDIT_FRACTION=0.5;
export const TRAINING_CREDIT_LABEL='50%';
export function effectiveCalorieGoal(calorieGoal:number,burnedKcal=0){return Math.round(calorieGoal+Math.max(0,burnedKcal)*TRAINING_CREDIT_FRACTION);}
export function dailyScore(input:{calories:number;calorieGoal:number;protein:number;proteinGoal:number;activityMinutes:number;rest:boolean;water:number;waterGoal:number;meals:number;burnedKcal?:number;spentKcal?:number|null}) {
 const fraction=(v:number,g:number)=>g>0?Math.min(1,Math.max(0,v/g)):0;
 // Calorias: proporcional até a meta do dia (meta + 50% do treino líquido). Comer até o
 // equilíbrio (ingerido = gasto do dia, saldo zero) não tira ponto; acima disso decai e
 // zera quando o excesso passa de metade da meta do dia.
 const goal=effectiveCalorieGoal(input.calorieGoal,input.burnedKcal??0);
 const ceiling=Math.max(goal,input.spentKcal??0);
 const calorieFactor=goal<=0?0:input.calories<=goal?Math.max(0,input.calories/goal):input.calories<=ceiling?1:Math.max(0,1-Math.pow((input.calories-ceiling)/(0.5*goal),0.8));
 // Proteína e água acima da meta não penalizam (a fração trava em 1).
 const parts={Calorias:35*calorieFactor,Proteína:25*fraction(input.protein,input.proteinGoal),Atividade:input.activityMinutes>=20||input.rest?25:0,Água:10*fraction(input.water,input.waterGoal),Refeições:5*fraction(input.meals,3)};
 return {score:clampScore(Object.values(parts).reduce((a,b)=>a+b,0)),parts};
}
export const scorePartGoals={Calorias:35,Proteína:25,Atividade:25,Água:10,Refeições:5} as const;