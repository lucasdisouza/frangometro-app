import { z } from 'zod';
import type { Metric } from './journal-data';
export const profileMeasureFields = [
 {name:'Cintura',side:'Sem lado'}, {name:'Quadril',side:'Sem lado'}, {name:'Peito',side:'Sem lado'}, {name:'Pescoço',side:'Sem lado'},
 ...['Braço','Antebraço','Coxa','Panturrilha'].flatMap(name=>[{name,side:'Esquerdo' as const},{name,side:'Direito' as const}]),
] satisfies {name:string;side:Metric['side']}[];
export function measureFieldKey(field:{name:string;side:Metric['side']}) {return `${field.name}:${field.side}`;}
export function profileMeasureLabel(field:{name:string;side:Metric['side']}) {return field.side==='Sem lado'?field.name:`${field.name} ${field.side==='Esquerdo'?(/coxa|panturrilha/i.test(field.name)?'esquerda':'esquerdo'):(/coxa|panturrilha/i.test(field.name)?'direita':'direito')}`;}
export function prepareProfileMeasures(metrics:Metric[],values:Record<string,string>,makeId:()=>string) {
 const next=[...metrics];const entries:{metric:Metric;value:number;label:string}[]=[];
 for(const field of profileMeasureFields){const text=values[measureFieldKey(field)]??'';if(!text.trim())continue;const value=decimalValue(text);const label=profileMeasureLabel(field);const issue=value===null?'Confira a medida.':measureProblem(label,value);if(issue)throw new Error(issue);if(value===null)continue;
 let metric=next.find(m=>m.name===field.name&&m.side===field.side);
 if(!metric){metric={id:makeId(),name:field.name,side:field.side,unit:'cm',period:'Semanal',reminder:false};next.push(metric);}
 entries.push({metric,value,label});
 }
 return {metrics:next,entries};
}
export const activityFactors={'Sedentário':1.2,'Leve':1.375,'Moderado':1.55,'Intenso':1.725,'Muito intenso':1.9} as const;
// Fonte única: onboarding e Dados base mostram a mesma descrição para o mesmo fator.
export const activityDescriptions:Record<keyof typeof activityFactors,string>={'Sedentário':'Quase nenhum exercício na semana','Leve':'Exercício 1 a 3 dias por semana','Moderado':'Exercício 3 a 5 dias por semana','Intenso':'Exercício 6 a 7 dias por semana','Muito intenso':'Treino pesado todo dia ou trabalho braçal'};
export type BaseData={weight:number|null;height:number|null;age:number|null;formula:'Feminina'|'Masculina'|'Média das duas'|'Prefiro não informar';activity:keyof typeof activityFactors;objective:'Manter'|'Perder'|'Ganhar';pace:number;targetWeight:number|null};
export const emptyBase:BaseData={weight:null,height:null,age:null,formula:'Prefiro não informar',activity:'Sedentário',objective:'Manter',pace:.25,targetWeight:null};
export const baseSchema=z.object({weight:z.number().min(30,'Peso: use 30 a 300 kg.').max(300,'Peso: use 30 a 300 kg.'),height:z.number().min(100,'Altura: use 100 a 250 cm.').max(250,'Altura: use 100 a 250 cm.'),age:z.number().int().min(18,'O app é para 18 anos ou mais.').max(100,'Idade: use 18 a 100 anos.'),formula:z.enum(['Feminina','Masculina','Média das duas','Prefiro não informar']),activity:z.enum(['Sedentário','Leve','Moderado','Intenso','Muito intenso']),objective:z.enum(['Manter','Perder','Ganhar']),pace:z.number().min(0).max(1),targetWeight:z.number().min(30).max(300).nullable()});
export type Targets={calories:number;protein:number;fat:number;carbs:number;fiber:number;water:number};
export const genericTargets:Targets={calories:2100,protein:140,carbs:240,fat:65,fiber:30,water:2500};
export const targetKeys=['calories','protein','carbs','fat','fiber','water'] as const;
export const targetLabels:Record<keyof Targets,string>={calories:'Calorias · kcal',protein:'Proteína · g',carbs:'Carboidrato · g',fat:'Gordura · g',fiber:'Fibra · g',water:'Água · ml'};
export const estimateDisclaimer='Estimativa baseada em fórmulas gerais. Não é prescrição médica nem nutricional. Gestantes, pessoas com doença, uso de medicamento ou histórico de transtorno alimentar devem procurar um profissional.';
export function calculateTargets(input:BaseData){const d=baseSchema.parse(input);const female=10*d.weight+6.25*d.height-5*d.age-161;const male=10*d.weight+6.25*d.height-5*d.age+5;const basal=d.formula==='Feminina'?female:d.formula==='Masculina'?male:(female+male)/2;const factor=activityFactors[d.activity];const total=basal*factor;const floor=d.formula==='Feminina'?1200:1500;const pace=Math.min(d.pace,d.weight*.01);const requested=d.objective==='Perder'?-d.pace*1000:d.objective==='Ganhar'?Math.min(500,Math.max(250,d.pace*1000)):0;const adjustment=d.objective==='Perder'?-pace*1000:requested;const calories=Math.round(d.objective==='Perder'?Math.max(floor,total+adjustment):total+adjustment);const protein=Math.round(d.weight*(d.objective==='Manter'?1.2:1.6)*10)/10;const fat=Math.round(calories*.25/9*10)/10;const carbs=Math.round(Math.max(0,(calories-protein*4-fat*9)/4)*10)/10;const targets:Targets={calories,protein,fat,carbs,fiber:Math.round(calories/1000*14*10)/10,water:Math.round(d.weight*35)};return {data:d,basal,total,factor,adjustment,requested,floor,pace,targets,approximate:d.formula==='Prefiro não informar'||d.formula==='Média das duas',warnings:[...(d.objective==='Perder'&&d.pace>d.weight*.01?['Ritmo limitado a 1% do peso por semana. Procure um profissional para um plano individual.']:[]),...(d.objective==='Perder'&&total+adjustment<floor?[`Déficit limitado ao piso de ${floor} kcal. Procure um profissional.`]:[])]};}
export function decimalValue(value:string){const number=Number(value.trim().replace(',','.'));return value.trim()&&Number.isFinite(number)?number:null;}
export function measureProblem(name:string,value:number){const max=/cintura|quadril|peito/i.test(name)?250:/pescoço/i.test(name)?100:150;return !Number.isFinite(value)||value<10||value>max?`${name}: use 10 a ${max} cm.`:null;}
/** Fonte única: metas calculadas vêm de Dados base (objetivo+ritmo); só override manual explícito fica fora da sincronização. */
export function syncTargets(calculated:Targets,current:Targets,manual:(keyof Targets)[]):Targets{const next={...calculated};for(const key of manual)next[key]=current[key];return next;}
export function targetsDiffer(a:Targets,b:Targets){return targetKeys.some(key=>a[key]!==b[key]);}
