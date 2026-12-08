# Spec: calendário, montar rotina, cores e legendas

## Diagnóstico (antes)
1. **Dois calendários diferentes** para o mesmo dado: Treino > Plano (caixas, semana começa na segunda, cores amarelo/azul/rosa, ícones ✓ – ×) e Evolução > Calendário (bolinhas, semana começa no domingo, anel vermelho). Palavras diferentes: "Faltas", "faltou", "Folgas", "Planejados", "treinou".
2. **Cores sem legenda à vista**: no Treino a legenda ficava depois do mês inteiro (fora da tela); azul = folga e rosa = faltou só se aprendia por tentativa; na Evolução o vermelho era "faltou" e o preto "atividade".
3. **Textos escondidos no celular** (nome do treino sumia abaixo de 600px), "Exemplos fictícios…", "inclui segundos treinos".
4. **Tocar num dia** abria telas diferentes (caixa com botões x folha com lista suspensa + seta sem texto).
5. **Montar rotina**: 3 caminhos (Treino > "Montar semana / rotação" com lista numerada + subir/descer/apagar + data; onboarding com 3 modos; editor de rotina com campos soltos). Palavras diferentes para o mesmo: "Sem plano", "Folga planejada", "Descanso".
6. **Editor de rotina**: botões só com ícone, 7 campos por exercício, "Aquecimento W".
7. **Mapa muscular**: intensidade em amarelo sem legenda.

## Regras
- Uma cor = um significado. Só amarelo pastel, preto, branco, cinza. Sem azul, rosa, vermelho no calendário.
- Nunca só cor: cada estado também tem forma/ícone/texto.
- Legenda curta SEMPRE logo abaixo do título do mês, com o mesmo desenho das casas.
- Um calendário só (componente `TrainingCalendar`), usado em Treino > Plano e Evolução > Calendário. Semana começa na segunda.

## Vocabulário único
| Estado | Desenho | Texto |
|---|---|---|
| Treinou | amarelo cheio + ✓ | "Treinou" |
| Planejado | borda tracejada | "Planejado" |
| Não fez (planejado no passado) | cinza + × | "Não fez" |
| Folga | sem desenho, escrito "folga" | — |
| Atividade (Strava/manual) | bolinha preta no canto | "Atividade" |
| Hoje | anel grosso | "Hoje" |

Resumo do mês usa as mesmas palavras e desenhos: Treinou / Planejado / Não fez.

## Tocar num dia (uma folha só)
Título = data. "O que rolou" (lista). "Treino deste dia": botões com texto (cada rotina, Folga, "Seguir a rotação"). Botão marcado = o que está valendo.

## Montar semana (uma tela só, no Treino e no onboarding)
Duas abas: **Dias da semana** (padrão; 7 linhas, cada uma com uma rotina ou Folga) e **Sequência** (A → B → C → folga, repete; recomeça hoje). A aba "Datas" sai: para um dia só, toque no dia no calendário. Um botão "Salvar" fixo. Palavra única: **Folga**.

## Editor de rotina
Cada exercício mostra só Séries e Descanso; "Mais opções" guarda reps mín/máx, séries de aquecimento e superset. Botões com texto: "Adicionar exercício", "Apagar rotina".

## Mapa muscular
Legenda de uma linha: "Mais escuro = mais séries".

## Fora do escopo (registrado)
Anel do Hoje (cada pedaço tem a cor do chip rotulado logo abaixo: já funciona como legenda). Não redesenhado.

## Verificação
- `scripts/verify-calendar.cjs`: 390x844 e 360x640; sem rolagem horizontal; legenda dentro da tela sem rolar; rótulos de dia visíveis; ≥44px nos botões; nenhuma cor fora da paleta nas casas.
- Testes unitários dos estados do dia.
