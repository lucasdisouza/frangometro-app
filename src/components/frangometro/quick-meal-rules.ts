import { foods,foodPortion } from './complete-data';
import { correctedNutrition,type NutritionValues } from './nutrition-values';
export type QuickFoodRow={text:string;foodId:string;grams:number;issue:string;overrides?:Partial<NutritionValues>|undefined};
const clean=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\s-]/g,' ').replace(/\s+/g,' ').trim();
export function parseQuickMeal(text:string):QuickFoodRow[] {
 return text.split(/\n|;|\+|,(?!\d)|\s+e\s+/i).map(v=>v.trim()).filter(Boolean).map(part=>{
  const quantity=part.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gramas?)\b/i);
  const grams=quantity?Number(quantity[1]?.replace(',','.'))*(quantity[2]?.toLowerCase()==='kg'?1000:1):0;
  const unitQuantity=part.match(/^\s*(\d+(?:[.,]\d+)?)\s+(?!g\b|kg\b)(.+)/i);
  const name=clean(part.replace(quantity?.[0]??'','').replace(unitQuantity&&!quantity?unitQuantity[1]??'':'','').replace(/^\s*de\s+/i,''));
  const singular=name.replace(/ovos/g,'ovo');
  const candidates=foods.filter(f=>{const n=clean(f.nome);return n===singular||n.includes(singular);});
  const exact=candidates.find(f=>clean(f.nome)===name);const match=exact??(candidates.length===1?candidates[0]:undefined);
  const unitGrams=!quantity&&unitQuantity&&match?.porcao_g?Number(unitQuantity[1]?.replace(',','.'))*match.porcao_g:0;
  return {text:part,foodId:match?.id??'',grams:grams||unitGrams||(!quantity&&unitQuantity&&singular==='ovo'?Number(unitQuantity[1]?.replace(',','.'))*50:0),issue:!match?(candidates.length?'Escolha o alimento: há mais de uma opção.':'Alimento não reconhecido. Escolha na lista.'):(grams||unitGrams)<=0?'Informe a quantidade em gramas.':''};
 });
}
export function quickMealValues(row:QuickFoodRow){const food=foods.find(f=>f.id===row.foodId);return food&&row.grams>0&&Number.isFinite(row.grams)?correctedNutrition(foodPortion(food,row.grams),row.overrides):null;}
export function quickMealTotal(rows:QuickFoodRow[]){return rows.reduce((total,row)=>{const values=quickMealValues(row);return values?{calories:total.calories+values.calories,protein:Math.round((total.protein+values.protein)*10)/10,carbs:Math.round((total.carbs+values.carbs)*10)/10,fat:Math.round((total.fat+values.fat)*10)/10,fiber:Math.round((total.fiber+values.fiber)*10)/10}:total;},{calories:0,protein:0,carbs:0,fat:0,fiber:0});}