# Social Frangômetro — spec fase 1 (todos os usuários)

Decisão de Lucas (22/12/2026): social é para **todo mundo**, não só Lucas × Yago.
Estrutura completa: `social-frangometro-estrutura-2026-12-23.md` (goal).
Regras puras já no código: `src/components/frangometro/social-rules.ts` + testes.

## Princípios inegociáveis
- Opt-in com consentimento separado; conta nasce **sem** perfil social.
- Privado por padrão; descoberta desligada; busca só por `@username` exato.
- Amizade **mútua** (pedido → aceite); sem seguir, sem feed público, sem DM na fase 1.
- Feed só de amigos, cronológico, sem algoritmo. Nada publica automático:
  compartilhar treino é ação explícita com prévia exata.
- **Nunca** no social: peso, medidas, dieta/calorias, localização/academia,
  horário exato/rotina, sono, saúde. Post de treino = resumo genérico ("feito hoje").
- Bloquear/denunciar em perfil, post, comentário e pedido. Bloqueio silencioso,
  bilateral, revoga acesso na hora (inclusive mídia).
- Social 18+ na fase 1 (ECA Digital/LGPD: sem estrutura de supervisão, menor fora).
- Foto: remover metadados (GPS/horário) antes de guardar; mídia em storage
  privado com URL temporária, nunca pública permanente.
- Rate limit no servidor (fonte: `RATE_LIMITS` em social-rules.ts).

## Schema (aplicar via Lovable — banco é gerenciado por ele, AGENTS.md)
Não editar `supabase/migrations/` à mão. Pedir ao Lovable as tabelas abaixo,
todas com RLS ligado e **negar por padrão**:

- `social_profiles(user_id PK FK profiles, username unique citext, display_name,
  bio, avatar_path, discoverable bool default false, opted_in_at, paused bool,
  created_at, updated_at)` — sem nenhum campo de saúde.
- `friendships(user_a, user_b, status: pendente|amigos, requested_by, created_at,
  expires_at, PK(user_a,user_b) com user_a<user_b)` — aceite só pelo outro lado.
- `blocks(blocker_id, blocked_id, created_at, PK(blocker_id,blocked_id))`.
- `social_posts(id, author_id, kind: treino|texto|foto, text, media_path,
  created_at, deleted_at)` — sem horário de treino, sem carga/peso.
- `social_reactions(post_id, user_id, kind, PK(post_id,user_id,kind))`.
- `social_comments(id, post_id, author_id, text, created_at, deleted_at)`.
- `social_reports(id, reporter_id, target_kind, target_id, category, created_at,
  status)` — só admin lê; denunciante nunca exposto.
- `invite_codes(code PK, owner_id, expires_at, max_uses, uses)` — convite
  revogável, uso limitado.

### RLS (resumo das policies)
- `social_profiles`: SELECT só próprio, amigo mútuo, ou descoberta ligada
  (e nunca se houver bloqueio em qualquer direção). UPDATE/INSERT/DELETE só próprio.
- `friendships`: SELECT só participantes; INSERT só como `requested_by=auth.uid()`;
  UPDATE para `amigos` só pelo participante que **não** pediu; DELETE por qualquer participante.
- `blocks`: tudo só do próprio `blocker_id`.
- `social_posts/comments/reactions`: SELECT só autor ou amigo mútuo do autor
  (sem bloqueio); INSERT só próprio e amigo do autor (comentário/reação);
  UPDATE/DELETE só autor. Post de quem pausou/revogou some para os outros.
- `social_reports`: INSERT próprio; SELECT nenhum (só service role/admin).
- Storage social: bucket privado separado; policy espelha a do post.

## Servidor (server functions, padrão reminders.functions.ts)
Toda ação valida `requireSupabaseAuth`, revalida amizade/bloqueio no servidor
(esconder botão não é controle), aplica rate limit e `sensitiveWarnings`
(aviso + confirmação antes de publicar padrão de peso/telefone/link).
Nunca ler `frango_docs`/peso/dieta para montar feed.

## UI fase 1
- Aba/seção "Amigos" dentro de Perfil (sem apertar a nav de 5): ativar social
  (consentimento + username + 18+), meu perfil, pedidos, amigos, convite
  link/QR/código, busca por @username.
- Feed de amigos (cronológico) + compartilhar treino ao finalizar (opt-in por post).
- Reações do Rael; comentários só de amigos; denunciar/bloquear em tudo.
- Pausar social / excluir identidade social sem apagar treino/dieta.

## Antes de lançar (checklist)
- [ ] Schema + RLS aplicados via Lovable e testados como: visitante, dono,
      amigo, não amigo, ex-amigo, bloqueado, bloqueador.
- [ ] Denúncia chega a fila com responsável e prazo; foto denunciada sai do ar.
- [ ] Termos do social + idade 18+ + aviso de privacidade (LGPD) publicados.
- [ ] Rate limit e anti-enumeração de username ativos no servidor.
- [ ] Excluir conta/identidade social apaga posts, mídia e relações.

## Implementação fase 1 (23/12/2026)
Sem tabela nova: documentos JSON no bucket privado existente, só o servidor
(service role) lê/escreve e revalida amizade/bloqueio em cada ação
(`src/lib/social.functions.ts` + regras puras testadas em `social-rules.ts` e
`src/lib/social-store.ts`). UI em Perfil › Amigos (`social.tsx`): ativar
opt-in 18+, busca por @ exato com descoberta ligada, pedido/aceite/recusa,
feed cronológico só de amigos, post explícito (treino de hoje opcional),
reações do Rael, denunciar, bloquear/desbloquear, pausar e apagar o social.
Foto de post e comentários ficam para a fase 2, junto dos desafios.
