import type { MealEstimateItem } from './rael-ai.types';
import { rescaleSnapshot } from './micronutrientes';
// Mudou as gramas: macros e micros acompanham na mesma proporção.
export function scaleEstimate(row:MealEstimateItem,grams:number){if(!Number.isFinite(grams)||grams<=0||row.grams<=0)return row;const ratio=grams/row.grams;const micros=rescaleSnapshot(row.micros,row.grams,grams);return {...row,grams,calories:Math.round(row.calories*ratio),protein:Math.round(row.protein*ratio*10)/10,carbs:Math.round(row.carbs*ratio*10)/10,fat:Math.round(row.fat*ratio*10)/10,fiber:Math.round(row.fiber*ratio*10)/10,...(micros?{micros}:{micros:undefined})};}
