# Recursos só do dono (Enviar ao Saúde, Vincular ao Painel)

- Lista no servidor: variável de ambiente `PRIVATE_FEATURE_USERS` (e-mails ou ids de usuário, separados por vírgula). Vazia ou ausente = ninguém vê (falha fechada). Nada vai para o bundle público.
- App: `getPrivateAccess` (função de servidor, exige login) diz se a conta está na lista. Fora dela, o botão "Enviar ao Saúde" e a linha "Vincular ao Painel" não aparecem.
- Servidor: `/api/public/painel-resumo` devolve 403 se o dono do token não estiver na lista, mesmo com token válido.
- Dados continuam isolados por usuário (RLS só-dono). Nenhuma tabela nova.
- Para ligar: definir `PRIVATE_FEATURE_USERS=<e-mail do Lucas>` nos segredos do Lovable e publicar.
