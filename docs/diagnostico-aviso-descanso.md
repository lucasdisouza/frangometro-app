# Aviso de descanso com a tela bloqueada: o que conferir

Perfil > Lembretes > **Testar aviso de descanso (diagnóstico)** mostra cada elo com ✓/✕ e o motivo. Pare no primeiro ✕:

1. Permissão: iPhone Ajustes > Notificações > Frangômetro > Permitir.
2. Tela de Início: abra pelo ícone, não pelo Safari.
3. Service worker/inscrição: só no endereço publicado (não no preview). Toque "Ativar lembretes".
4. Servidor: no Lovable (Cloud > Secrets) devem existir `VAPID_PRIVATE_SEED`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`. O painel diz quais faltam (nunca mostra valores).
5. Push direto: se falhar com 400/401/403, a chave VAPID mudou depois da inscrição: desative o aparelho e ative de novo.
6. Agendamento: 401 = `QSTASH_TOKEN` errado.
7. Chamada de volta: se o QStash aceitou mas não chamou, abra console.upstash.com > QStash > Logs, ache a mensagem pelo id e veja o erro (401 = chaves de assinatura; 404/5xx = endereço do app).
8. Se tudo ✓ e ainda não chega bloqueado: modo Foco/Não perturbe do iPhone.

Tabelas para olhar no Supabase: `push_subscriptions` (uma linha por aparelho) e `rest_timers` (`sent=true` depois da chamada).
