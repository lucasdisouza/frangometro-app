import {expect,it} from 'vitest';
import {stravaActivities,stravaCalories,hasStravaScope,hevyWorkouts,freshActivities,safeSportsOrigin,excludesStravaFromAI} from '@/lib/sports-rules';
it('converts Strava seconds and meters without inventing calories',()=>{expect(stravaActivities([{id:123,name:'Corrida',start_date:'2026-11-16T10:00:00Z',moving_time:1800,distance:5000}])).toEqual([{id:'strava:123',name:'Corrida',at:'2026-11-16T10:00:00Z',minutes:30,distanceKm:5,kcal:null,source:'Strava'}]);});
it('does not duplicate imported activities',()=>{const activities=stravaActivities([{id:123,name:'Corrida',start_date:'2026-11-16T10:00:00Z',moving_time:1800}]);expect(freshActivities([{id:'record',legacyId:'strava:123'}],activities)).toEqual([]);expect(freshActivities([],activities)).toHaveLength(1);});
it('preserves Hevy sets, units and stable identity',()=>{const [w]=hevyWorkouts([{id:'w1',title:'Upper',start_time:'2026-11-16T10:00:00Z',end_time:'2026-11-16T11:00:00Z',exercises:[{title:'Supino',exercise_template_id:'e1',sets:[{weight_kg:40,reps:10,type:'warmup'},{weight_kg:60,reps:8,type:'normal'}]}]}]);expect(w?.legacyId).toBe('hevy:w1');expect(w?.exercises[0]?.sets.map(s=>[s.kg,s.reps,s.type])).toEqual([[40,10,'W'],[60,8,'']]);});
it('rejects unsafe callback origins',()=>{expect(safeSportsOrigin('https://frangometro.lovable.app')).toBe('https://frangometro.lovable.app');expect(()=>safeSportsOrigin('https://evil.test/path')).toThrow();expect(()=>safeSportsOrigin('http://evil.test')).toThrow();expect(()=>safeSportsOrigin('https://user:pass@evil.test')).toThrow();});

it('keeps Strava data out of AI context',()=>{expect(excludesStravaFromAI({legacyId:'strava:123'})).toBe(true);expect(excludesStravaFromAI({details:JSON.stringify({provider:'Strava'})})).toBe(true);expect(excludesStravaFromAI({details:JSON.stringify({provider:'adidas Running'})})).toBe(false);});

import { stravaToImport } from '@/lib/sports-rules';
describe('stravaToImport', () => {
  const walk = { id: 'strava:1', name: 'Caminhada', at: '2026-11-20T12:00:00.000Z', minutes: 40, distanceKm: 3, kcal: 150, source: 'Strava' as const };
  it('importa caminhada nova', () => { expect(stravaToImport([], [walk], [])).toHaveLength(1); });
  it('não repete o que já foi importado', () => { expect(stravaToImport([{ legacyId: 'strava:1' }], [walk], [])).toHaveLength(0); });
  it('esporte legítimo a ±20 min do treino NÃO é descartado', () => { expect(stravaToImport([], [walk], [{ start: Date.parse(walk.at) - 5 * 60000, end: Date.parse(walk.at) + 55 * 60000 }])).toHaveLength(1); });
  it('força no horário do treino já no histórico não duplica (manual e automático)', () => {
    const lift = { ...walk, id: 'strava:2', name: 'Push', sport: 'WeightTraining' };
    const w = [{ start: Date.parse(walk.at) - 5 * 60000, end: Date.parse(walk.at) + 55 * 60000, name: 'Push' }];
    expect(stravaToImport([], [lift], w)).toHaveLength(0);
    expect(stravaToImport([], [lift], [])).toHaveLength(1);
  });
});
it('reads calories only from the activity detail, ignoring zero or missing',()=>{expect(stravaCalories({calories:312.6})).toBe(313);expect(stravaCalories({calories:0})).toBeNull();expect(stravaCalories({})).toBeNull();});
it('reads the Strava scope whether it comes with commas or spaces',()=>{expect(hasStravaScope('read,activity:read_all,activity:write','activity:write')).toBe(true);expect(hasStravaScope('activity:read_all activity:write read','activity:write')).toBe(true);expect(hasStravaScope('read,activity:read_all','activity:write')).toBe(false);expect(hasStravaScope(undefined,'x')).toBe(false);});
