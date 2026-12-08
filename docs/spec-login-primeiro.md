# Spec: login com Google na primeira tela (08/12/2026)

## Problema (Lucas)
Responde o onboarding inteiro, entra com Google no meio e o app pede tudo de novo. Causa: o passo "Conta" ficava depois de ~15 perguntas; o Google recarrega a página e as respostas, que só existiam na memória da tela, se perdiam.

## Comportamento novo
- Depois da abertura, o primeiro passo é "Conta": "Continuar com Google", "Entrar com e-mail" ou "Seguir sem conta".
- Quem já tem sessão pula o passo Conta (uma vez). Quem já tem perfil na nuvem (`onboarded` sincronizado) não vê o onboarding: a tela só abre depois da busca na nuvem terminar.
- Quem entra com Google no primeiro passo volta para o passo seguinte (Nome) e as respostas passam a ser gravadas na conta.
- Quem escolhe "Seguir sem conta" responde normalmente e, se entrar depois, vale o merge existente.

## Verificação
- tsc + 543 testes.
- Playwright em 390x844 e 360x640: primeira tela do onboarding sem login mostra o Google e não corta.
- Em produção: entrar com Google, conferir que não pede o onboarding de novo depois de recarregar.
