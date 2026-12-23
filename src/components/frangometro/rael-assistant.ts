import { contextConsentKey } from './rael-chat-rules';
// Ponte fina entre o estado do app e as funções de IA do Rael.
import { useCallback } from 'react';
import { deviceGemini,deviceEstimate } from './gemini-device';

import { useFrango } from './state';
import { useJournal } from './journal-state';
import { useComplete } from './complete-state';
import { mealsForDate } from './meal-record-rules';
import type { MealEstimate } from './rael-ai.types';
import { enrichEstimateItems } from './nutrient-estimate';

function dayKey(value: string | number | Date) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// Dias seguidos com pelo menos um registro, contando de hoje para trás.
export function countStreak(records: { at: string }[], today: string) {
  const days = new Set(records.map((record) => dayKey(record.at)));
  let count = 0;
  const cursor = new Date(`${today}T12:00:00`);
  while (days.has(dayKey(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

export function useRaelAssistant() {
  const s = useFrango();
  const j = useJournal();
  const c = useComplete();


  const ask = useCallback(async () => {
    const sleep = j.records.filter((record) => record.kind === 'sleep').at(-1);
    const todayMeals = mealsForDate(s.allMeals, c.today, c.today);
    const context = {
      data: {
        date: c.today,
        calories: todayMeals.reduce((total, meal) => total + meal.calories, 0),
        calorieGoal: c.profile.calories,
        water: s.water,
        waterGoal: c.profile.water,
        mood: s.mood,
        sleepMinutes: sleep ? sleep.value : null,
        trainedToday: c.todayWorkouts.length > 0,
        weight: s.weight,
        streakDays: countStreak(j.records, c.today),
        respostasRael:j.raelAnswers.filter(a=>a.at.slice(0,10)===c.today),
      },
    };
    try {const value=await deviceGemini('Você é Rael: frango de massinha brasileiro, inclusivo, irônico com o sofá e consigo mesmo, nunca com corpo ou pessoa. Sem culpa ou prescrição. Carinhoso sem sarcasmo; sofrimento sem humor, indique CVV 188. Responda JSON {"line":"uma ou duas frases"}. Dados escolhidos: '+JSON.stringify(localStorage.getItem(contextConsentKey)==='true'?context:{data:null}));const line=(value as {line?:unknown}).line;return typeof line==='string'?{line}:{line:'',error:'Resposta incompleta.'};}catch(e){return {line:'',error:e instanceof Error?e.message:'Não foi possível conversar.'};}
  }, [ c.profile.calories, c.profile.water, c.today, c.todayWorkouts.length, j.records, s.allMeals, s.mood, s.water, s.weight]);

  // IA identifica alimento e gramas; proteína/macros/micros são completados
  // pela base (TACO) quando o nome casa, senão ficam os estimados pela IA.
  const estimate = useCallback(async (image: string | string[], hint?: string): Promise<MealEstimate & { error?: string }> => {
    const result = await deviceEstimate(hint ?? 'Foto de refeição', image);
    return { ...result, items: enrichEstimateItems(result.items) };
  }, []);

  const estimateText = useCallback(async (text: string): Promise<MealEstimate & { error?: string }> => {
    const result = await deviceEstimate(text);
    return { ...result, items: enrichEstimateItems(result.items) };
  }, []);

  return { ask, estimate, estimateText };
}
