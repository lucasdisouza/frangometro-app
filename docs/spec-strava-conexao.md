# Spec: conexão do Strava que não cai depois do treino

## Problema
Ao terminar o treino, o envio automático ao Strava mostra "reconecte" e o Lucas precisa autorizar de novo.

## Causas encontradas no código (CONFIRMADO por leitura; banco não consultado)
1. Qualquer 401/403 do Strava vira "Reconecte sua conta" e o app marca a conexão como caída (`result.error.includes('Reconecte')`), sem tentar renovar o token antes.
2. `stravaAccess` só renova pelo relógio (`expires_at`). Se o token for invalidado antes (outra renovação em paralelo, token trocado), a chamada recebe 401 e não há nova tentativa.
3. Duas renovações paralelas (envio do treino + importação automática) usam o mesmo refresh token; a perdedora falha com mensagem de "cadastro", sem reler o token já renovado.
4. Falha de rede/5xx do Strava na renovação também aparece como recusa, sem causa real.

## Comportamento novo
- 401 do Strava: renova o token (relendo antes o salvo; se outra chamada já renovou, só usa o novo) e repete a chamada UMA vez. Só depois de falhar de novo é "reconectar".
- Renovação com `invalid_grant`/400/401 relê a credencial: se o refresh token salvo mudou, usa o salvo. Só se continuar recusado é "reconectar".
- 403, 429, 5xx, rede: NÃO derrubam a conexão. Mostram a causa real (código + mensagem do Strava, sem segredos).
- O servidor devolve `needsReconnect` explícito; o app deixa de procurar a palavra "Reconecte" no texto.
- Escopo `activity:write` ausente continua pedindo reconexão (única causa legítima, junto com token realmente revogado).

## Verificação
Testes unitários com `fetch` simulado: 401→renova→200; 401→renova→401 (reconectar); 403 e 5xx (sem reconectar, causa visível); refresh em corrida; renovação 400 com token já trocado; app não vai a "reconectar" por 403/429/rede.

## Fora do alcance / NÃO CONFIRMADO
Strava ponta a ponta no iPhone; o Lucas aperta Reconectar uma vez após o deploy (token salvo hoje pode já estar inválido).
