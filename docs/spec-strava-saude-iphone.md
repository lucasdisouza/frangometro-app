# Spec: dados de saúde do iPhone e Strava

## CONFIRMADO (código + Strava real do Lucas, 26/11)
- Importação: ao abrir/voltar ao app (máx. 1x/min) lê 30 atividades mais recentes do Strava (sem webhook). Dedup por id e por treino do app (±20 min).
- A lista `/athlete/activities` NÃO traz calorias; o app gravava kcal=null e mostrava só estimativa. Corrigido: busca o detalhe (`/activities/{id}`) só das novas (até 8).
- No Strava do Lucas há caminhada, patinação e treinos do Frangômetro (enviados pelo app). Nenhuma atividade com frequência cardíaca/dispositivo Apple Watch apareceu nas últimas 8: o Strava não está recebendo do Apple Health.

## Limites (CONFIRMADO por natureza das plataformas)
- PWA no Safari não lê o Apple Health. Strava não repassa passos, sono nem peso via API de atividades.

## NÃO CONFIRMADO
- Se o Strava no iPhone está autorizado no Saúde (Ajustes > Saúde > Acesso a dados > Strava).
- Webhook do Strava (tempo real) não implementado; exige assinatura no app Strava e chave de verificação.

## Caminho para passos/peso/sono
Atalho do iOS (Automação diária) lendo Saúde e enviando a um endpoint do app com token pessoal. Exige tabela nova, migração e token: NÃO implementado nesta rodada (precisa de decisão do Lucas).
