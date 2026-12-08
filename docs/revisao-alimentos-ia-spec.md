# Revisão dos alimentos identificados pela IA (spec)

## Problema
Depois que a IA identifica os alimentos (foto ou texto), a pessoa só consegue mudar a
quantidade ou remover. Se a IA errou o alimento (ex.: viu "batata" onde era "mandioca"),
não há como trocar: tem que remover e buscar de novo, sem ver o que a IA tinha escolhido.

## Comportamento novo
1. Depois da IA, cada item aparece em uma lista de revisão com o aviso "Confira o que a IA viu".
2. Cada item tem um botão visível **Trocar** (sem precisar abrir nada antes). Ele abre uma busca
   dentro do próprio item; ao escolher um resultado da base do app (TACO/estimativas já existentes),
   o item passa a ser aquele alimento, **mantém os gramas** e kcal/proteína/carbo/gordura/fibra
   são recalculados na hora pela base. O item deixa de ser "estimativa da IA".
3. Ajustar quantidade, remover item e adicionar item faltante (busca de cima) continuam como estão.
4. Um toque confirma quando está tudo certo: o botão "Lançar …" não muda.
5. Nenhum valor nutricional novo: só a base `foods` (via `foodPortion`). Sem resultado na busca, a
   pessoa vê "Nada encontrado" e o item original fica como estava.
6. Vale para os dois caminhos que mostram itens da IA: lista da refeição (`MealFoodEntry`) e
   `EstimatedMeal` (foto/texto rápido).

## Persistência
O item trocado é gravado como qualquer refeição (`logMeal`), com `detail = "<nome do alimento> · <g> g"`.
Verificação: lançar, desmontar e remontar o app (recarregar) e ler a refeição do armazenamento local.

## Telas
Sem overflow horizontal em 390x844 e 360x640. Busca e resultados em coluna, botões com 44px.

## Verificação
- `food-swap-rules.test.ts`: busca, troca mantendo gramas, recálculo contra `foods` reais.
- `food-swap.test.tsx`: fluxo Trocar → buscar → escolher → total muda; remover; lançar grava o alimento certo.
- Playwright em 390x844 e 360x640: sem overflow, captura antes/depois.
