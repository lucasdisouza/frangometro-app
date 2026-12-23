import {describe,it,expect} from 'vitest';
import {foods,exercises,baseExercises,foodPortion,workingVolume,parseHevy,mergeWorkouts,initialRoutines} from '@/components/frangometro/complete-data';
import {dailyScore,getMeterLevel} from '@/components/frangometro/meter-levels';
describe('Supplied package and preview rules',()=>{
 it('includes all 516 supplied foods plus the rest of TACO',()=>{expect(foods.filter(f=>f.id.startsWith('alim-')&&Number(f.id.slice(5))<=516)).toHaveLength(516);expect(foods.length).toBeGreaterThan(890);});
 it('includes all 175 supplied exercises plus the public-domain bank',()=>{expect(baseExercises).toHaveLength(175);expect(exercises.length).toBeGreaterThan(900);});
 it('scales nutrients per 100 grams',()=>{const food=foods[0];if(!food)throw Error();expect(foodPortion(food,50).calories).toBe(64);});
 it('scores the exact 35/25/25/10/5 weights',()=>{const r=dailyScore({calories:2100,calorieGoal:2100,protein:140,proteinGoal:140,activityMinutes:20,rest:false,water:2500,waterGoal:2500,meals:3});expect(r.parts).toEqual({Calorias:35,Proteína:25,Atividade:25,Água:10,Refeições:5});expect(r.score).toBe(100);});
 it('qualifies activity at 20 minutes, not 19',()=>{const base={calories:0,calorieGoal:2100,protein:0,proteinGoal:140,rest:false,water:0,waterGoal:2500,meals:0};expect(dailyScore({...base,activityMinutes:19}).parts.Atividade).toBe(0);expect(dailyScore({...base,activityMinutes:20}).parts.Atividade).toBe(25);});
 it('planned rest qualifies as activity',()=>expect(dailyScore({calories:0,calorieGoal:2100,protein:0,proteinGoal:140,rest:true,water:0,waterGoal:2500,meals:0,activityMinutes:0}).parts.Atividade).toBe(25));
 it('allows GALO ALFA only up to 110 percent calorie target',()=>{expect(getMeterLevel(80,2310,2100).name).toBe('GALO ALFA');expect(getMeterLevel(80,2311,2100).name).toBe('FRANGO');});
 it('excludes W from volume but includes D/F',()=>expect(workingVolume([{id:'x',rest:90,min:8,max:12,note:'',sets:[{kg:10,reps:10,type:'W',done:true,rpe:8},{kg:20,reps:10,type:'D',done:true,rpe:8},{kg:20,reps:5,type:'F',done:true,rpe:8}]}])).toBe(300));
 it('sanitizes non-numeric Hevy reps and rpe instead of saving NaN',()=>{const csv='title,start_time,exercise_title,set_type,weight_kg,reps,rpe\nPush,2026-11-14 07:00,Bench Press (Barbell),normal,40,abc,xyz';const set=parseHevy(csv)[0]?.exercises[0]?.sets[0];expect(set?.reps).toBe(0);expect(set?.rpe).toBe(8);});
 it('does not duplicate reimported Hevy workouts',()=>{const csv='title,start_time,exercise_title,set_type,weight_kg,reps\nPush,2026-11-14 07:00,Bench Press (Barbell),warmup,20,10\nPush,2026-11-14 07:00,Bench Press (Barbell),normal,40,8';const parsed=parseHevy(csv);expect(parsed).toHaveLength(1);expect(parsed[0]?.exercises[0]?.id).toBe('supino-reto-barra');expect(mergeWorkouts(parsed,parseHevy(csv))).toHaveLength(1);});
 it('all routines reference supplied exercises',()=>{for(const r of initialRoutines())for(const e of r.exercises)expect(exercises.some(x=>x.id===e.id)).toBe(true);});
});
import { matchLibraryExercise } from '@/components/frangometro/complete-data';
import { repairHevyRefs } from '@/components/frangometro/data-repair';
describe('Hevy em português casa com a biblioteca', () => {
  it.each([
    ['Supino Reto (Barra)', 'supino-reto-barra'],
    ['Remada curvada com barra', 'remada-curvada'],
    ['Remada com halteres', 'remada-unilateral'],
    ['Remada sentado em máquina', 'remada-maquina'],
    ['Rosca direta em pé com barra EZ', 'rosca-direta'],
    ['Rosca martelo com halteres', 'rosca-martelo'],
  ])('%s', (name, id) => expect(matchLibraryExercise(name)).toBe(id));
  it('nome desconhecido não casa', () => expect(matchLibraryExercise('Exercício inventado')).toBeNull());
  it('conserta histórico já importado sem vínculo', () => {
    const out = repairHevyRefs([{ exercises: [{ id: 'hv-supinoretobarra', note: 'Supino Reto (Barra)' }] }], matchLibraryExercise);
    expect(out[0]!.exercises[0]!.id).toBe('supino-reto-barra');
  });
});
describe('nomes em inglês e português do export real do Hevy', () => {
  it.each([
    ['Incline Bench Press (Barbell)', 'supino-incl-barra'],
    ['Agachamento (Barra)', 'agachamento-livre'],
    ['EZ Bar Biceps Curl', 'rosca-w'],
    ['Lateral Raise (Dumbbell)', 'elevacao-lateral'],
    ['Plank', 'prancha'],
  ])('%s', (name, id) => expect(matchLibraryExercise(name)).toBe(id));
});
