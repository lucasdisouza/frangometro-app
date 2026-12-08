import { useEffect, useState } from 'react';
import { useFrango } from './state';
import { useComplete } from './complete-state';
import { useJournal } from './journal-state';
import { mealsForDate } from './meal-record-rules';
import { burnedKcal, dayElapsed, energyBalance } from './daily-balance-rules';
import { uniqueWorkouts } from './workout-analysis';
import { dateKey } from './training-plan';

/** Balanço do dia selecionado: ingerido − (gasto basal até agora + gasto em treino/atividade). */
export function useDayBalance() {
  const s = useFrango(); const c = useComplete(); const j = useJournal();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 60000); return () => clearInterval(t); }, []);
  const meals = mealsForDate(s.allMeals.filter(m => !m.id?.startsWith('demo-')), s.selectedDate, c.today);
  const ingested = meals.reduce((n, m) => n + m.calories, 0);
  const burned = burnedKcal(j.records, uniqueWorkouts(c.history), at => dateKey(at), s.selectedDate, c.baseData.weight);
  return { ...energyBalance(ingested, c.baseData, burned, dayElapsed(s.selectedDate, c.today, new Date())), mealCount: meals.length };
}
