# Spec: onboarding com conta, nome e rotinas (22/11/2026)

## Problemas relatados
1. A primeira tela do onboarding não pede login (e-mail ou Google).
2. Nenhuma tela pede o nome.
3. Criar rotina no onboarding é confuso: o editor ficava cortado (o corpo da tela não rola) e só dava para criar uma rotina e uma sequência.

## Comportamento novo
- **Tela 1 "Conta"**: botão "Continuar com Google", botão "Entrar com e-mail" (abre /auth e volta ao onboarding) e "Agora não, usar sem conta". Se já há sessão, mostra "Você entrou como X" e segue.
- **Tela 2 "Nome"**: "Como o Rael te chama?". Pré-preenchido com o nome da conta, se houver. Obrigatório (ou Pular o onboarding). Grava em `profile.name` (aparece em Perfil e na saudação da Hoje).
- **Treino, tela "Suas rotinas"**: lista de rotinas (editar/remover), "Criar rotina" (nome, exercícios, séries, repetições, carga, descanso, num painel que rola) quantas vezes quiser, e "Importar do Hevy" (mesmo fluxo de Treino > Importar Hevy).
- **Treino, tela "Agenda"**: três modos sobre o mesmo modelo `TrainingPlan`:
  - Dias da semana: cada dia = rotina ou descanso (plano de 7 dias começando na segunda).
  - Sequência: A → B → C → descanso, repetindo (atalho "usar a ordem das rotinas").
  - Datas: rotina em uma data específica (`exceptions`).
- Tudo grava na hora em `routines` e `training-plan` (localStorage, que o app já sincroniza na nuvem).

## Verificação
- Testes unitários das regras de agenda.
- Roteiro Playwright com dados reais: percorre o onboarding, cria 2 rotinas, agenda por semana, recarrega a página e confere `routines`/`training-plan`/`profile.name` no armazenamento e na tela.
