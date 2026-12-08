// Tipos compartilhados entre a tela e o servidor. Nada aqui lê segredos.
export type RaelRequest = {
  date: string;
  calories: number;
  calorieGoal: number;
  water: number;
  waterGoal: number;
  mood: string;
  sleepMinutes: number | null;
  trainedToday: boolean;
  weight: number | null;
  streakDays: number;
};

export type MealEstimateItem = {
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type MealEstimate = {
  items: MealEstimateItem[];
  confidence: 'alta' | 'média' | 'baixa';
  note: string;
};

export type MealEstimateRequest = { image: string; hint?: string | undefined };
