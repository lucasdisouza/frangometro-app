# Editar e apagar atividade registrada (spec)

Problema: atividade (caminhada etc.) registrada com dados errados não tinha como corrigir nem apagar.

## Onde
Anel → toque em **Atividade** → lista do dia. Cada linha de atividade ganha dois botões: lápis (editar) e lixeira (apagar/ocultar).

## Regras
- Manual: editar nome, duração, distância (se o tipo tem), data/hora, calorias, anotação. Apagar = pop-up de confirmação; o registro apagado é guardado numa cópia local (`frangometro:atividades-apagadas`, últimas 30) antes de sair.
- Strava: não edita (a cópia do Strava nunca é alterada, nem o Strava). Botão vira **Ocultar**: o registro fica no diário com `hidden:true` (assim o importador automático não traz de volta) e some do anel, histórico, balanço e metas.
- Treinos de academia (Hevy etc.) continuam apagando pela tela de Treino.
- Recalcula na hora: anel Atividade (minutos), balanço (kcal gastas), calendário, metas de treino.
- Correção junto: distância de atividade manual era gravada como `km` mas lida como `distance`; agora lê os dois.

## Verificador
1. Testes unitários (regras puras): ocultar, remover, editar, filtro de ocultas no cálculo.
2. Navegador 390x844 e 360x640: lista, folha de edição e pop-up sem corte nem rolagem horizontal.
3. Persistência: criar, editar, recarregar e conferir; apagar, recarregar e conferir.
