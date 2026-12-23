import foods from '@/data/alimentos.json';
import baseExercises from '@/data/exercicios.json';
import extraExercises from '@/data/exercicios-extra.json';
import academiaExercises from '@/data/exercicios-academia.json';
// Biblioteca completa: 175 curados + exercícios de academia brasileira + Free Exercise DB traduzido.
// O casamento de nomes do Hevy usa só os curados, para não mudar o que já foi importado.
export type Exercise = Omit<typeof baseExercises[number], 'nome_en'> & { nome_en?: string };
const exercises: Exercise[] = [...baseExercises, ...(academiaExercises as Exercise[]), ...(extraExercises as Exercise[])];
export { foods, exercises, baseExercises, academiaExercises };
export type FoodItem = typeof foods[number];
export type SetEntry = { kg:number; reps:number; done:boolean; type:''|'W'|'D'|'F'; rpe:number; note?:string };
export type WorkoutExercise = { id:string; sets:SetEntry[]; rest:number; min:number; max:number; note:string; title?:string; superset?:boolean };
export type ExternalWorkoutIds = { hevy?:string; strava?:string };
export type Routine = { id:string; name:string; exercises:WorkoutExercise[]; externalIds?:Pick<ExternalWorkoutIds,'hevy'> };
export type Workout = { id:string; name:string; routineId?:string; planId?:'primary'|'secondary'; start:number; end?:number; exercises:WorkoutExercise[]; origin:'App'|'Hevy'|'Painel'; note:string; countInVolume?:boolean; legacyId?:string; importId?:string; muscles?:string[]; externalIds?:ExternalWorkoutIds };
export const normalize = (v:string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export function foodPortion(item:FoodItem, grams:number) {
 const factor=Math.max(0,grams)/100;
 return {calories:Math.round(item.kcal_100g*factor),protein:Math.round(item.proteina_g_100g*factor*10)/10,carbs:Math.round(item.carboidrato_g_100g*factor*10)/10,fat:Math.round(item.gordura_g_100g*factor*10)/10,fiber:Math.round(item.fibra_g_100g*factor*10)/10};
}
export function workingVolume(ex:WorkoutExercise[]) {return ex.reduce((total,e)=>total+e.sets.filter(s=>s.done&&s.type!=='W').reduce((n,s)=>n+s.kg*s.reps,0),0);}
export function workingSets(ex:WorkoutExercise[]) {return ex.reduce((n,e)=>n+e.sets.filter(s=>s.type!=='W').length,0);}
export function estimatedRM(kg:number,reps:number) {return Math.round(kg*(1+reps/30)*10)/10;}
export function nextLoad(sets:SetEntry[], max:number, step:number) {const work=sets.filter(s=>s.type!=='W');return work.length>0&&work.every(s=>s.done&&s.reps>=max)?Math.max(...work.map(s=>s.kg))+step:null;}
function makeEx(id:string, kg=12):WorkoutExercise {return {id,sets:Array.from({length:3},()=>({kg,reps:10,done:false,type:'' as const,rpe:8})),rest:90,min:8,max:12,note:''};}
export function initialRoutines():Routine[] {
 const pick=(group:string,count:number)=>exercises.filter(e=>e.grupo_muscular===group).slice(0,count).map(e=>e.id);
 return [
  {name:'Push A',ids:[...pick('Peito',3),...pick('Ombros',1),...pick('Tríceps',2)]},
  {name:'Pull A',ids:[...pick('Costas',3),...pick('Bíceps',2)]},
  {name:'Legs',ids:[...pick('Quadríceps',2),...pick('Posteriores',2),...pick('Panturrilha',1)]},
  {name:'Push B',ids:[...pick('Peito',2),...pick('Ombros',2),...pick('Tríceps',1)]},
  {name:'Pull B',ids:[...pick('Costas',2),...pick('Bíceps',2),...pick('Antebraço',1)]},
  {name:'Upper B',ids:['supino-reto-halter','remada-unilateral',...pick('Ombros',1),...pick('Bíceps',1),...pick('Abdômen',1)]},
 ].map((r,i)=>({id:`routine-${i}`,name:r.name,exercises:r.ids.map((id,j)=>makeEx(id,12+j*2))}));
}
export function demoHistory():Workout[] {
 const routines=initialRoutines();const now=new Date();now.setHours(7,0,0,0);
 return Array.from({length:12},(_,i)=>{const startDay=new Date(now.getTime()-(i*2+1)*86400000);const r=routines[(startDay.getDay()+6)%7]??routines[0];if(!r)throw new Error('No routines');const start=now.getTime()-(i*2+1)*86400000;return {id:`demo-${i}`,name:r.name,start,end:start+(39+i*2)*60000,origin:'Painel' as const,routineId:r.id,note:'Exemplo fictício',exercises:r.exercises.map((e,j)=>({...e,sets:e.sets.map((s,k)=>({...s,kg:s.kg+i+j,reps:8+((i+j+k)%5),done:true}))}))};});
}
export function parseCSV(text:string):string[][] {
 const clean=text.replace(/^\uFEFF/,'');const first=clean.split('\n')[0]??'';const separator=first.includes(';')?';':',';
 const rows:string[][]=[];let row:string[]=[];let cell='';let quoted=false;
 for(let i=0;i<clean.length;i++){const c=clean[i];if(c==='"'){if(quoted&&clean[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(c===separator&&!quoted){row.push(cell);cell='';}else if(c==='\n'&&!quoted){row.push(cell.replace(/\r$/,''));if(row.some(Boolean))rows.push(row);row=[];cell='';}else cell+=c;}
 if(quoted)throw new Error('Aspas incompletas no CSV');row.push(cell.replace(/\r$/,''));if(row.some(Boolean))rows.push(row);return rows;
}
const aliases:Record<string,string>={benchpressbarbell:'supino-reto-barra',benchpressdumbbell:'supino-reto-halter',latpulldowncable:'puxada-frente',tricepspushdown:'triceps-pulley',squatbarbell:'agachamento-livre',deadliftbarbell:'levantamento-terra',dumbbellrow:'remada-unilateral'};
const STOP=new Set(['com','de','da','do','na','no','em','a','o','e','para','pe','ez','sentado','sentada']);
const SYN:Record<string,string>={halteres:'halter',halteres_:'halter',cabo:'polia',pulley:'polia',barras:'barra',maquinas:'maquina',unilateral:'unilateral'};
const nameTokens=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(t=>t&&!STOP.has(t)).map(t=>SYN[t]??t);
const EXTRA_ALIASES:Record<string,string>={remadacomhalteres:'remada-unilateral',remadacomhalter:'remada-unilateral',remadasentadoemmaquina:'remada-maquina',supinoretohalteres:'supino-reto-halter',supinoinclinadohalteres:'supino-incl-halter',supinoinclinadobarra:'supino-incl-barra',bicicletahorizontal:'bike',agachamentobarra:'agachamento-livre',elevacaopelvicabarra:'elevacao-pelvica',panturrilhaempehalter:'panturrilha-pe',roscadiretabarraw:'rosca-w',barrafixanegativa:'barra-fixa',remadaserrotehalter:'remada-unilateral',flexao:'flexao',extensaodetricepsunilateralhalter:'triceps-halter-cabeca',puxadaaltacabo:'puxada-frente',crucifixomaquina:'peck-deck',tricepsnapolia:'triceps-pulley',agachamentohalter:'agachamento-goblet',afundo:'afundo',abdominal:'abdominal-supra',flexaocomapoiodosjoelhos:'flexao-apoiada',inclinebenchpressbarbell:'supino-incl-barra',bentoverrowbarbell:'remada-curvada',seatedrowmachine:'remada-maquina',ezbarbicepscurl:'rosca-w',hammercurldumbbell:'rosca-martelo',lyinglegraise:'elevacao-pernas-solo',chestflydumbbell:'crucifixo-halter',shoulderpressdumbbell:'desenvolvimento-halter',lateralraisedumbbell:'elevacao-lateral',kneelingpushup:'flexao-apoiada',romaniandeadliftbarbell:'terra-romeno',squatdumbbell:'agachamento-goblet',lunge:'afundo',standingcalfraise:'panturrilha-pe',crunch:'abdominal-supra',singlearmtricepextensiondumbbell:'triceps-halter-cabeca',lungedumbbell:'afundo',legpressmachine:'leg-press-45',ellipticaltrainer:'eliptico',treadmill:'esteira',extensaodetricepshalter:'triceps-halter-cabeca',plank:'prancha',bicepcurlbarbell:'rosca-direta',inclinebenchpressdumbbell:'supino-incl-halter',crossbodyhammercurl:'rosca-martelo',tricepsropepushdown:'triceps-corda',singlearmcablerow:'remada-baixa',overheadpressdumbbell:'desenvolvimento-halter',skullcrusherdumbbell:'triceps-halter-testa',standingcalfraisedumbbell:'panturrilha-pe',remadanabarrat:'remada-cavalinho',puxadaaltapegadafechadacabo:'puxada-triangulo',roscadiretahalter:'rosca-alternada',singlearmcablecrossover:'crossover',seatedcablerowvgripcable:'remada-baixa',remadasentadacompegadaemvcabo:'remada-baixa',puxadaaltamaquina:'puxada-frente',tbarrow:'remada-cavalinho',tricepsextensiondumbbell:'triceps-frances',sideplank:'prancha-lateral',walking:'caminhada',jumpingjack:'polichinelo',jumprope:'corda',skating:'patins',jumpsquat:'agachamento-salto',mountainclimber:'mountain-climber',pushup:'flexao',invertedrow:'remada-invertida',pushupclosegrip:'flexao-diamante'};
/** Casa o nome de um exercício (Hevy em português ou inglês) com o da biblioteca; null se não houver certeza. */
export function matchLibraryExercise(name:string):string|null{
 const key=normalize(name);const direct=aliases[key]??EXTRA_ALIASES[key]??baseExercises.find(e=>normalize(e.nome)===key)?.id;if(direct)return direct;
 const q=new Set(nameTokens(name));if(q.size<2)return null;
 let best:{id:string;n:number}[]=[];
 for(const e of baseExercises){const t=new Set(nameTokens(e.nome));if(t.size<2||![...t].every(x=>q.has(x)))continue;if(!best.length||t.size>best[0]!.n)best=[{id:e.id,n:t.size}];else if(t.size===best[0]!.n)best.push({id:e.id,n:t.size});}
 return best.length===1?best[0]!.id:null;
}
// Só para importações novas e para comparar exercícios: nome exato (PT ou EN) dos exercícios de academia e extras.
// matchLibraryExercise fica só com os 175 curados, porque o reparo automático usa ele e não pode trocar ids já gravados.
const extraByName=new Map<string,string>();
for(const e of [...academiaExercises, ...extraExercises] as Exercise[])for(const n of [e.nome,e.nome_en]){if(!n)continue;const k=normalize(n);if(!k)continue;const had=extraByName.get(k);extraByName.set(k,had===undefined||had===e.id?e.id:'');}
/** Casa com os 175 curados e, se não achar, com o nome exato de um exercício extra; null se não houver certeza. */
export function matchImportExercise(name:string):string|null{return matchLibraryExercise(name)??(extraByName.get(normalize(name))||null);}
export function parseHevy(text:string):Workout[] {
 const rows=parseCSV(text);const header=rows.shift()?.map(v=>v.trim().toLowerCase())??[];
 if(!header.includes('start_time')||!header.includes('exercise_title'))throw new Error('O CSV precisa de start_time e exercise_title.');
 const at=(row:string[],key:string)=>row[header.indexOf(key)]??'';
 const grouped=new Map<string,Workout>();
 for(const row of rows){const raw=at(row,'start_time');let start=new Date(raw).getTime();if(!Number.isFinite(start)){const months:Record<string,string>={jan:'Jan',fev:'Feb',mar:'Mar',abr:'Apr',mai:'May',jun:'Jun',jul:'Jul',ago:'Aug',set:'Sep',out:'Oct',nov:'Nov',dez:'Dec'};start=new Date(raw.replace(/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\b/ig,m=>months[m.toLowerCase()]??m)).getTime();}if(!Number.isFinite(start))throw new Error('Data de treino inválida.');
  const id=`hv${start}`;let w=grouped.get(id);if(!w){const end=new Date(at(row,'end_time')).getTime();w={id,name:at(row,'title')||'Treino',start,end:Number.isFinite(end)?end:start+3600000,origin:'Hevy',note:'',exercises:[]};grouped.set(id,w);}
  const name=at(row,'exercise_title');const key=normalize(name);const match=baseExercises.find(e=>normalize(e.nome)===key);const eid=matchImportExercise(name)??match?.id??`hv-${key}`;
  let e=w.exercises.find(e=>e.id===eid);if(!e){e={id:eid,sets:[],rest:90,min:8,max:12,note:name,title:name};w.exercises.push(e);}
  const t=at(row,'set_type').toLowerCase();const kg=Math.round(Number(at(row,'weight_kg')||Number(at(row,'weight_lbs'))*.4536)*10)/10;
  const reps=Number(at(row,'reps')||at(row,'duration_seconds')||0);const rpe=Number(at(row,'rpe')||8);e.sets.push({kg:Number.isFinite(kg)?kg:0,reps:Number.isFinite(reps)&&reps>0?reps:0,done:true,type:/warm|aquec/.test(t)?'W':/drop/.test(t)?'D':/fail|falha/.test(t)?'F':'',rpe:Number.isFinite(rpe)?rpe:8});
 }return [...grouped.values()];
}
export function workoutFingerprint(w:Workout) {return JSON.stringify([w.exercises.some(e=>e.sets.length)?null:w.id,w.start,w.end??null,w.planId??'primary',normalize(w.name),w.exercises.map(e=>[e.id,e.sets.map(s=>[s.kg,s.reps,s.type,s.done])])]);}
export function mergeWorkouts(current:Workout[], incoming:Workout[]) {
 const ids=new Set(current.map(w=>w.id));const prints=new Set(current.map(workoutFingerprint));
 // Treino já enviado ao Hevy/Strava volta na leitura com outro id e horário arredondado: o id externo evita gravar duas vezes.
 const ext=new Set(current.flatMap(w=>Object.entries(w.externalIds??{}).filter(([,v])=>v).map(([k,v])=>`${k}:${v}`)));
 return [...current,...incoming.filter(w=>{const print=workoutFingerprint(w);const keys=Object.entries(w.externalIds??{}).filter(([,v])=>v).map(([k,v])=>`${k}:${v}`);if(ids.has(w.id)||prints.has(print)||keys.some(k=>ext.has(k)))return false;ids.add(w.id);prints.add(print);keys.forEach(k=>ext.add(k));return true;})];
}