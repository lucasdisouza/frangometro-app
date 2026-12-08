# Spec: sugestão de carga por padrão, não por um treino máximo

## Hoje (antes)
- `electric-training.tsx` mostra "Subiu de nível · meta: X kg" assim que **um único treino** (o aberto) tem todas as séries no topo da faixa. Passo fixo (`profile.step`). É o comportamento que o Lucas não quer.
- `progression-hint.tsx` + `progressionSuggestion`: 2 últimos treinos com todas as séries no topo da faixa na mesma carga. Passo fixo por equipamento (halter 2, barra 2,5, máquina 5). Qualquer treino ruim entre os 2 últimos zera a sugestão; um ruim isolado derruba tudo.
- `plateauSuggestion`: 3 treinos sem melhorar o 1RM estimado, sugere semana leve (-10%).
- Não existe: travar na mesma carga e mesmas reps sem avançar; aumento em %; configuração.

## Regras novas (configuráveis, padrões entre parênteses)
`ProgressionConfig`: `sessions` (2), `minPct` (2,5), `maxPct` (5), `stallSessions` (2), `tolerateBad` (1). Faixa de reps = `min`/`max` do exercício (padrão do app 8 a 12).

1. **Topo da faixa**: todas as séries de trabalho (aquecimento nunca conta) com reps >= `max` na mesma carga por `sessions` treinos seguidos. Sugere subir a carga e voltar a `min` reps.
2. **Tamanho do salto**: 2,5% a 5% da carga, arredondado ao menor passo do equipamento (halter 2, barra/polia 2,5, máquina 5, outros = passo do perfil). Nunca menos que um passo.
3. **Travou**: `stallSessions` treinos seguidos com a mesma carga e as mesmas reps por série, sem chegar ao topo. Sugere +1 rep nas séries abaixo do topo, ou subir a carga.
4. **Treino ruim isolado não derruba**: com 2 treinos no topo seguidos de 1 treino ruim (carga menor, menos reps ou menos séries), a sugestão continua. Dois ruins seguidos (`tolerateBad`+1) derrubam.
5. Se o último treino já usou carga maior que a do topo, o aumento já foi feito e não sugere de novo.
6. Remover o aviso "Subiu de nível" por treino único (a meta de carga passa a vir só da regra 1).

## Verificador (`src/test/progressao-dupla.test.ts`)
Casos sintéticos: dois treinos iguais (travou), um treino ruim isolado, dois ruins, topo da faixa, treino já avançado, aquecimento ignorado, % por equipamento. Mais **dados reais**: recorte do export do Hevy do Lucas (86 treinos, 8 exercícios) percorrido treino a treino, comparando a regra antiga com a nova e conferindo que nunca sugere subir com um único treino no topo.

## Tela
Mesmo cartão `.hv-progression` (sem tela nova), com 3 botões que quebram linha. Conferir sem corte em 390x844 e 360x640.
