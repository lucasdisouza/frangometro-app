# Objetivos mensuráveis e Metas diárias

**Problema:** Objetivos era texto livre com "Atual" digitado; "Metas diárias" caía num campo de texto genérico ("Objetivo: Perder") sem as metas.

**Objetivos (`goal-rules.ts`)** — catálogo padrão, progresso calculado dos registros (nada de digitar o atual):
- Prazo: Peso corporal e Gordura corporal (parte do valor registrado na criação), Carga em um exercício (maior série feita sem aquecimento no histórico).
- Semanal (seg a dom, sem prazo): Treinar por semana (dias com treino concluído ou atividade/Strava), Bater a proteína, Calorias na meta (±10%, hoje só conta depois de fechar), Beber a água (dias na meta das Metas diárias), Minutos de atividade.
- Personalizado: único tipo manual.
- Cartão: anel %, valor atual, meta, prazo, faltando, status (meta batida/adiantado/no ritmo/atrasado/sem dados) e os 7 dias da semana nos semanais.
- Objetivos antigos "Treinar por semana" são reconhecidos e passam a ser automáticos; os demais viram "personalizado".

**Metas diárias (`daily-targets.tsx`)** — kcal, proteína, carbo, gordura, fibra e água editáveis com limites (`daily-targets-rules.ts`), origem de cada número (calculada/manual/genérica), Objetivo como seleção Perder/Manter/Ganhar, recálculo opcional preservando metas manuais e "Como é calculada?".

**Verificação:** `src/test/goal-rules.test.ts` (regras) e `scripts/verify-goals.cjs` (navegador, dados semeados, 390x844 e 360x640, persistência após recarregar).
