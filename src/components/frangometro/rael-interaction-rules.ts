import type { JournalRecord } from './journal-data';
import { riskSignal } from './journal-data';
import { dateKey } from './training-plan';
export type RaelAnswer={id:string;questionId:string;field:string;value:string|number;label:string;at:string};
export type QuestionVisit={id:string;at:string;answered:boolean};
export const hourMs=3600000;
export const questionLifetime=5*60000;
export const reactionDuration=9000;
/** Milliseconds a time-of-day/question pose stays before Rael returns to the daily level form. */
export const momentPoseDuration=60000;
/** Hoje mostra a imagem do cenário/momento atual (rodízio sem repetir); o nível do medidor fica no selo ao lado. Sem momento, cai no nível. */
export function todayRaelForm<P>(levelPose:P,moment:{pose:P;support?:boolean;transient?:boolean}|undefined,_posing?:boolean):{pose:P;own:boolean}{return moment?{pose:moment.pose,own:true}:{pose:levelPose,own:false};}
export function mayAsk(id:string,visits:QuestionVisit[],answers:RaelAnswer[],now:Date){
 const day=dateKey(now);const time=now.getTime();const hour=now.getHours();
 if(id==='sono')return hour>=5&&hour<12&&!answers.some(a=>a.questionId==='sono'&&dateKey(a.at)===day)&&!visits.some(v=>v.id==='sono'&&dateKey(v.at)===day);
 const other=visits.filter(v=>v.id!=='sono');
 if(other.filter(v=>dateKey(v.at)===day).length>=2)return false;
 if(other.some(v=>time-new Date(v.at).getTime()<4*hourMs))return false;
 if(other.some(v=>v.id===id&&time-new Date(v.at).getTime()<6*24*hourMs))return false;
 return true;
}
export const moodQuestions:Record<string,string[]>={acordou:['Destruído','Normal','Pilhado'],dia:['Ruim','Média','Boa'],energia:['Baixa','Mais ou menos','Alta']};
export function moodFromAnswer(questionId:string,label:string){const i=moodQuestions[questionId]?.indexOf(label)??-1;return i<0?null:([1,3,5][i]??null);}
export function visibleVisit(visit:QuestionVisit,now:number){return !visit.answered&&now-new Date(visit.at).getTime()<questionLifetime;}
export function pickNoRepeat(lines:string[],last:string,random=Math.random()){const choices=lines.filter(s=>s!==last);return choices[Math.min(choices.length-1,Math.floor(random*choices.length))]??lines[0]??'';}
export function answerValue(values:string,label:string,index:number){const raw=values.split('(')[0]?.split('|')[index]?.trim()??label;const number=Number(raw);return raw!==''&&Number.isFinite(number)?number:raw;}
export function needsSupport(records:JournalRecord[],answers:RaelAnswer[],now:Date){
 const cutoff=now.getTime()-7*24*hourMs;const recent=records.filter(r=>new Date(r.at).getTime()>=cutoff);
 if(recent.some(r=>riskSignal(r.text??'')))return true;
 const lowDays=new Set(recent.filter(r=>r.kind==='mood'&&r.value===1).map(r=>dateKey(r.at)));
 const poorDays=new Set(answers.filter(a=>a.field==='nota_do_dia'&&a.value==='ruim'&&new Date(a.at).getTime()>=cutoff).map(a=>dateKey(a.at)));
 return lowDays.size>=3||poorDays.size>=3;
}
/** Regra única: o Rael só abre uma pergunta nova em momento calmo, sem modal aberto, campo em foco ou treino ativo. */
export function raelCalm(s:{dialogOpen:boolean;typing:boolean;workoutActive:boolean}){return !s.dialogOpen&&!s.typing&&!s.workoutActive;}
