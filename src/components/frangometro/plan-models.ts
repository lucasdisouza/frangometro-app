export const planModels = [
 {id:'custom',name:'Do zero',metrics:[]},
 {id:'run',name:'Corrida e fôlego',metrics:[{name:'Distância percorrida',unit:'km'},{name:'Tempo da sessão',unit:'min'}]},
 {id:'strength',name:'Força pra carregar tudo',metrics:[{name:'Carga do exercício escolhido',unit:'kg'},{name:'Repetições',unit:'repetições'}]},
 {id:'mobility',name:'Mobilidade sem drama',metrics:[{name:'Sessões na semana',unit:'sessões'},{name:'Duração da sessão',unit:'min'}]},
] as const;
export function createPlanModel(id:string){
 const model=planModels.find(m=>m.id===id);
 if(!model)return null;
 return {competition:model.id==='custom'?'':model.name,deadline:'',tests:model.metrics.map((m,i)=>({id:`${model.id}-${i}`,name:m.name,unit:m.unit,target:0,current:0}))};
}