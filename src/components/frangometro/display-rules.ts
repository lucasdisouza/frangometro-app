export const exampleMeals = [
 {id:'demo-breakfast',name:'Café da manhã',detail:'Ovos, pão e café',calories:380,protein:22,carbs:42,fat:14,fiber:3,time:'08:15'},
 {id:'demo-lunch',name:'Almoço',detail:'Arroz, feijão e frango',calories:620,protein:45,carbs:70,fat:18,fiber:11,time:'12:30'},
];
export function emptyDefaults(){return {meals:[],water:0,weight:0,mood:'Não registrado',routines:[],history:[]};}
export function visibleBalance(calories:number,mealCount:number,target:number){return mealCount<2?null:calories-target;}
export const deviceConsentKey='frangometro:device-consent';
export function deviceAccepted(device:string|null,legacy:string|null){return device==='true'||legacy==='true';}