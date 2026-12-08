# Rael: pergunta nunca interrompe

Problema: ao registrar refeição (ou qualquer fluxo), a pergunta do Rael abria sozinha em tela cheia (pop-up automático em `today-meter.tsx`), e a pergunta podia ser criada com um modal aberto, gastando os 5 minutos sem o Lucas ver.

## Pontos onde o Rael pergunta (mapa)
1. Agendamento da pergunta (efeito em `today-rael.tsx`): cria a visita (sono, café, água, cobranças...).
2. Pop-up automático da pergunta (`today-meter.tsx`): REMOVIDO.
3. Cartão do Rael na tela Hoje (`rael-fala`): mostra a pergunta com botão "Responder".
4. Falas de reação/lembrança (`reaction`, `recall`): só texto no cartão, sem modal; não mudam.
5. Onboarding e sugestão de metas: fluxos próprios do usuário, não são perguntas do Rael.

## Regra única
- Pergunta nova só nasce em momento calmo: nenhum diálogo/modal aberto, nenhum campo em foco (teclado), nenhum treino ativo, tela Hoje. (`raelCalm` em `rael-interaction-rules.ts`.)
- Quando calmo e na Hoje, aparece como cartão discreto; nunca abre sozinha em modal. O pop-up só abre quando o Lucas toca em "Responder".
- Se estiver ocupado, a pergunta espera (não é criada nem gasta cota diária) e entra quando a ação termina.
- Limites existentes (sono 1x, máx. 2 outras/dia, 4 h, 6 dias) não mudam.

## Verificação
- Teste unitário de `raelCalm`.
- Telas 390x844 e 360x640: o cartão já existente não muda de tamanho; pop-up não abre sozinho.
