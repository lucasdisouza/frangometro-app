import { describe,it,expect } from 'vitest';
import { nextMetricDate,validMood,riskSignal,moodResponse,periodRecords,reportSummary,type JournalRecord } from '@/components/frangometro/journal-data';
describe('Stage C journal rules',()=>{
 it('accepts only integer mood levels 1 to 5',()=>{expect([0,1,2,3,4,5,6,2.5].map(validMood)).toEqual([false,true,true,true,true,true,false,false]);});
 it.each([['Diária','2026-11-15'],['Semanal','2026-11-21'],['Quinzenal','2026-11-28'],['Mensal','2026-12-14']] as const)('respects %s periodicity',(period,date)=>{expect(nextMetricDate('2026-11-14T08:00:00Z',period)).toBe(`${date}T08:00:00.000Z`);});
 it('does not schedule optional measurements',()=>{expect(nextMetricDate('2026-11-14T08:00:00Z','Quando eu quiser')).toBeNull();});
 it('clamps monthly reminders to the last available day',()=>{expect(nextMetricDate('2026-01-31T08:00:00Z','Mensal')).toBe('2026-02-28T08:00:00.000Z');});
 it.each(['quero me machucar','estou sem esperança','vou parar de comer','compulsão'])('flags risk signal: %s',text=>{expect(riskSignal(text,3)).toBe(true);});
 it('switches to the same serious response regardless of personality for risk',()=>{expect(moodResponse('me machucar',[],3)).toBe(moodResponse('me machucar',[],1));expect(riskSignal('Foi um bom dia',4)).toBe(false);});
 it('reports only recorded data within the selected period',()=>{const records:JournalRecord[]=[{id:'1',at:'2026-11-14T07:00:00Z',kind:'water',name:'Água',value:250,unit:'ml',source:'registro manual'},{id:'2',at:'2026-10-01T07:00:00Z',kind:'meal',name:'Almoço',value:520,unit:'kcal',source:'registro manual'}];const filtered=periodRecords(records,7,'2026-11-14T08:00:00Z');expect(filtered.map(r=>r.id)).toEqual(['1']);expect(reportSummary(filtered).find(r=>r.kind==='meal')?.count).toBe(0);expect(reportSummary(filtered).find(r=>r.kind==='water')?.records[0]?.value).toBe(250);});
});