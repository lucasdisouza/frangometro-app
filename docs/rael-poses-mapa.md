# Poses do Rael: inventário e mapa de uso

Regras: uma pose por contexto, nunca a mesma em telas vizinhas, sem arte nova, sem reescrever arte aprovada, sem tela cortada (390x844 e 360x640). Onde falta pose, a lacuna está listada no fim para o Gemini gerar.

## 1. Inventário (26 imagens registradas em `rael-images.ts`)
acenando, acolhendo, alongando, bebendo-agua, biceps, cansado, comemorando, comemorando-com-confete, comendo, correndo, dormindo, frango, galo-alfa, levantando-halter, maos-na-cintura, medindo, na-balanca, no-celular, olhando-de-lado, ovo-chocando, pensativo, pintinho, preocupado, provocando, surpreso, triste. Extras em `public/rael/`: rael-chave, rael-piscar-1/2/3, ovo-1 a ovo-4 (onboarding).

Só 22 delas são "Pose" do tipo `rael-data.ts` (idle, acenando, feliz, ...). **correndo, medindo, no-celular, surpreso, comemorando-com-confete** só entram por imagem direta (`src`), por isso `RaelEmpty` recebe a chave da imagem.

Sem uso visível em tela fixa antes destes PRs: comemorando-com-confete (nenhum uso), medindo e surpreso (só em saudação sorteada do Hoje), correndo (só foto do treino).

## 2. Onde o Rael já aparece
| Tela | Pose | Observação |
|---|---|---|
| Hoje: cartão do Rael | sorteada por cena (hora, água, treino...) | reage a água, refeição, peso e treino registrados |
| Hoje: anel | pintinho / frango / galo-alfa por nota | |
| Treino: Último treino vazio | comemorando | pose errada (celebra sem treino) |
| Treino: sessão vazia | comemorando | idem |
| Treino: resumo | comemorando | sem diferença para recorde |
| Treino: convite Strava | maos-na-cintura | manter |
| Evolução: Peso/Treinos vazios | na-balanca / levantando-halter | PR #50 e outra thread (não mexer) |
| Papo com o Rael | por mensagem | |
| Gemini (ligar IA) | rael-chave | |
| Splash / onboarding | ovo, halter, galo-alfa | |
| Consentimento | pensativo | |
| Perfil | foto do usuário, fallback maos-na-cintura | |

## 3. Mapa de contextos (pose recomendada)
| Contexto | Pose | Status |
|---|---|---|
| 404 | surpreso | PR 1 |
| Erro de tela | preocupado | PR 1 |
| Hoje > Água vazia | bebendo-agua | PR 2 |
| Hoje > Refeições vazia | comendo | PR 2 |
| Hoje > Atividade vazia | correndo | PR 2 |
| Evolução > Medidas vazio | medindo | PR 3 |
| Evolução > Fotos (primeiro uso) | no-celular | PR 3 |
| Evolução > Humor vazio (sem nenhum registro) | pensativo | PR 3 |
| Treino > Último treino vazio | levantando-halter | PR 4 |
| Treino > sessão vazia | pensativo | PR 4 |
| Treino > resumo com recorde | comemorando-com-confete | PR 4 |
| Comer > Receitas vazio | comendo | PR 4 |
| Peso vazio / Treinos vazios | na-balanca / halter | PR #50 + thread da balança |
| Confirmações (água, refeição, peso, treino) | já reage no Hoje | manter |
| Descanso entre séries | cansado/alongando | NÃO feito: tela de treino ativo é densa, vira corte |
| Entrar / Criar conta | acenando | NÃO feito: a tela já passa da altura em 390x844 |
| Offline / sem rede | triste | lacuna (ver abaixo) |
| Lembretes bloqueados | dormindo | NÃO feito: avaliar com o Lucas |

## 4. Lacunas para o Gemini gerar (mesma massinha aprovada)
1. Offline / sem conexão (tomada ou cabo solto, expressão triste).
2. Carregando (olhando o relógio de areia; hoje só há loading-rael.png fora do app).
3. Recorde de carga (com medalha ou troféu).
4. Sequência / streak (com chama pequena, sem exagero).
5. Lembrete (tocando sino ou olhando relógio).
6. Descanso entre séries (sentado, respirando, copo ao lado).
7. Meta de água batida (garrafa vazia e satisfeito).
8. Strava conectado (relógio no pulso, correndo).
9. Sem permissão de notificação (sino riscado, acolhedor).
