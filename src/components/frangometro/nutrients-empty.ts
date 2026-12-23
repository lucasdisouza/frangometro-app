// Dia sem refeição não é dado perdido: é dia novo (ou dia sem registro).
// A tela explica o zero em vez de mostrar tudo zerado sem contexto.
export function previousDayKey(today: string): string {
  const d = new Date(`${today}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function emptyNutrientsNotice(input: {
  selectedDate: string;
  today: string;
  yesterdayCalories: number | null;
}): string | null {
  if (input.selectedDate !== input.today) return 'Nenhuma refeição registrada neste dia.';
  const base = 'Dia novo por aqui: nenhuma refeição registrada hoje ainda, por isso está zerado.';
  if (input.yesterdayCalories === null) return base;
  const kcal = Math.round(input.yesterdayCalories).toLocaleString('pt-BR');
  return `${base} Ontem fechou em ${kcal} kcal, nada se perdeu.`;
}
