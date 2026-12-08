# Spec: exercícios do dia, calendário/rotina e telas dos anéis

Pedido do Lucas (22/11): (1) ver fácil o exercício feito hoje (patinação puxada do Strava) e vê-lo no calendário; (2) tela de calendário e de montar rotinas confusa; (3) tocar em cada círculo do anel abre o que foi registrado e dentro um botão "Adicionar novo".

## Causa do bug (1)
Atividades do Strava entram como `records` do diário (`kind:'activity'`, `details` JSON com `kcal`, `distance`, `provider`). O calendário (`workoutDay`) só lê `history` (treinos de academia) → atividade nunca aparece. O Hoje não mostra lista de atividades; só soma minutos na nota.

## Mudanças
1. `day-activity.ts` (puro): `activitiesOn(records, history, date)` devolve atividades + treinos do dia com nome, minutos, kcal (do Strava ou estimativa 5 kcal/min já usada no balanço), km, origem. Testado em `src/test/day-activity.test.ts`.
2. Hoje: linha "Exercícios de hoje" abaixo dos anéis (só aparece se houver algo), toque abre a tela de Atividade do anel.
3. Anéis: cada círculo abre `PartDetail` (lista do que foi registrado naquele ponto, no dia selecionado) + botão "Adicionar novo" que abre o lançamento já existente.
4. Calendário (Treino › Plano e Evolução › Calendário): marca dias com atividade, lista no dia (nome · min · kcal) e conta no resumo.
5. Treino › Plano reorganizado: semana → hoje → calendário → "Meu plano" recolhido. Montar rotação: linhas compactas, atalhos em cima, salvar fixo embaixo.

## Verificação
Dados reais do Lucas (patinação 22/11 via Strava): conferir no navegador com dados semeados no mesmo formato do import, antes/depois lado a lado, e persistência após recarregar (localStorage).
