# Spec: Treino bom o bastante para largar o Hevy + Strava como o do Hevy

## Auditoria (o que já existe)
Séries kg×reps com tipos (N/W/D/F), coluna ANTERIOR, descanso com aviso, superset, notas, RPE, recordes na hora, biblioteca, rotinas, plano semanal, histórico, repetir treino, importar Hevy, calculadora de discos.

## Lacunas que pesam no dia a dia (Hevy faz, o Frangômetro não)
| # | Lacuna | Hoje | Alvo |
|---|--------|------|------|
| T1 | Tocar no ANTERIOR preenche kg×reps | só mostra | toque preenche a série |
| T2 | Finalizar com séries sem marcar | salva tudo, séries não feitas entram na contagem | pergunta: descartar as não feitas / marcar todas / voltar; sem nenhuma feita = oferece descartar |
| T3 | Editar treino já concluído | impossível (só apagar) | editar nome, data/hora, duração, nota, kg/reps, tipo, remover série |
| T4 | Histórico e recordes do exercício dentro do treino | só "Última vez" | menu do exercício abre histórico + recordes + gráfico |
| T5 | Tela não apaga durante o treino | apaga | Wake Lock enquanto o treino está aberto |
| T6 | Renomear o treino em andamento | impossível | campo em Configurações do treino |
| T7 | Notas do treino/exercício/série na tela de detalhe | não aparecem | aparecem |

## Strava (referência: integração do Hevy)
| # | Lacuna | Hoje | Alvo |
|---|--------|------|------|
| S1 | Envio automático ao concluir | só se a tela de resumo ficar aberta e o Strava já respondeu | fila global: qualquer treino concluído e não enviado (últimos 3 dias) é enviado em segundo plano, com nova tentativa ao abrir o app, voltar ao app e voltar a ter internet |
| S2 | Não duplicar | só confere o id local | antes de enviar, confere no Strava se já existe musculação no mesmo horário (±20 min, inclusive a que o Hevy mandou); se existir, marca como "já estava no Strava" |
| S3 | Status visível | só mensagem passageira | selo por treino (enviando / enviado / já estava / falhou + motivo) no resumo, no histórico e no detalhe, com "Tentar de novo" |
| S4 | Importar atividades | já existe (#13) | sem mudança |
| S5 | Respeitar o interruptor "enviar sozinho" | já existe | vale também para a fila |

## Regras
- Amarelo pastel único e preto, sem rolagem nova, nada publicado (Lucas aperta Publish).
- Strava ponta a ponta NÃO CONFIRMADO: só regras puras são provadas por teste; o envio real depende do Lucas testar no aparelho.
- Prova de persistência: teste de ciclo (gravar no localStorage, recarregar, ler) para edição de treino e para o status do Strava.

## Verificação
- Testes unitários das regras puras (finalizar, edição, fila, duplicado).
- Teste com o CSV real do Hevy do Lucas (se disponível) para o fluxo de edição.
- Navegador headless: iniciar treino, tocar ANTERIOR, finalizar com série sem marcar, recarregar e conferir.
