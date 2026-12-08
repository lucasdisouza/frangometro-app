# FRANGÔMETRO — consolidated evaluation release

## Round 22 — Aviso único de descanso
- [x] Concluir agendamento/envio único QStash: assinatura, validação, reserva atômica, cancelamento e substituição; sem aviso local duplicado nem cancelamento na expiração natural. 273 testes passaram, callback sem assinatura retorna 401 no navegador; build OK e checagem básica sem achados. Publicação autorizada será solicitada no mesmo endereço; envio real QStash/aparelho não comprovado e nenhuma notificação de teste enviada. Serviços de push restritos a fornecedores de navegador, sem redirecionamento.
- [x] Pedir os três segredos QStash em campos seguros, um por vez para facilitar no celular; os três foram salvos.
- [x] Reconciliar a estrutura da 0003 com o SQL repetível fornecido; ferramenta aplicou 0004_reconcile_rest_timers.sql com sucesso sem editar a 0003 ou registros.
- [x] Avisar sobre publicação e a limitação da migração, sem enviar notificações de teste.
- [x] Confirmar por consultas após aplicação: quatro colunas NOT NULL e defaults esperados, chave primária user_id, índice due_at WHERE sent=false, RLS ativada e política ALL authenticated com USING/WITH CHECK auth.uid()=user_id; permissões authenticated de leitura/inserção/edição/exclusão e acesso service_role confirmados. Estrutura anterior não pôde ser lida, portanto não é possível afirmar quais itens faltavam antes. Nenhuma notificação enviada.

## Round 21 — Refeições e início
- [x] Corrigir o corte da tela de entrada: cabeçalho fixo, formulário alinhado ao topo e rolagem interna para criação/avisos longos.
- [x] Fechar a tela de ativação ao salvar a chave individual de IA.
- [x] Alinhar os quatro botões de inclusão e permitir mudar a refeição de destino.
- [x] Explicar a fórmula de calorias de forma visível, sem confundir com gênero.
- [x] Permitir criar rotina com exercícios durante o início, confirmar antes de salvar e preservar planos existentes.
- [x] Testar seleção, gravação, criação e apresentação em celular e desktop.
- Prova: conta temporária criou rotina de 3 séries de 12 repetições a 20 kg, confirmou sequência treino/descanso; salvar chave fictícia fechou a tela sem chamada ao Google; arroz gravado no Almoço apareceu com 128 kcal em Comer. Botões alinhados em 390×710, 320×740 e 1280×1800; 259 testes passaram, sem erros de execução. Somente na prévia; chave real e celular físico não comprovados.

## Round 20 — Objetivos e indicadores
- [x] Fixar a estrutura de Objetivos e conter somente a lista de registros longos.
- [x] Corrigir colisões de números em indicadores, balanços e metas sem alterar os cálculos.
- [x] Conferir com os registros do dono em celular e desktop.
- Prova: Objetivos e Metas com área externa imóvel após gesto em 390×710, 320×740 e 1280×1800; indicadores sem colisões; três metas e revisão de peso acessíveis; nenhum valor salvo na conta do dono. 22 testes passaram, prévia sem erros. Não publicado; celular físico não comprovado.

## Round 19 — Telas estáveis
- [x] Impedir a rolagem da página nas cinco abas, sem reduzir fontes nem sobrepor navegação.
- [x] Manter listas e formulários longos acessíveis dentro de suas áreas, com cabeçalho e navegação fixos.
- [x] Verificar as cinco abas em celular e desktop.
- Prova: conta do dono em 390×710, 320×740 e 1280×1800; rolagem da página e da área principal igual a zero após gesto, nenhum controle abaixo da navegação; refeições e metas continuam abrindo. 254 testes passaram; nenhuma escrita em registros nem envio externo. Correção somente na prévia; gesto/teclado em celular físico não comprovados.

## Round 18 — Metas corporais e progresso
- [x] Criar uma tela de Metas no Perfil com objetivos e registros de peso, gordura e massa magra.
- [x] Mostrar progresso atual versus inicial e meta, sem inventar registros ausentes.
- [x] Ligar o peso atualizado ao balanço e às estimativas existentes, com regras puras e testes.
- Prova: peso 80 → 78 kg mudou gasto 2.099 → 2.075 kcal após confirmação; progresso 40%, gordura 50%, massa magra 60%; tudo persistiu após recarregar, sem erros ou corte em 320 px. 254 testes passaram. Sincronização inclui `body-goals`; escrita real Hevy/Strava e publicação continuam pendentes.

## Round 17 — Hoje maior e legível
- [x] Ampliar medidor, Rael, textos, valores e controles do Hoje sem reduzir a página inteira.
- [x] Transformar Lançar em um botão + e mover os atalhos de Papo e Relatório para o Perfil, sem perder acesso.
- [x] Conferir o estado de pergunta do Rael com respostas, sem cobrir o medidor ou o botão +.
- [x] Conferir ausência de sobreposição, corte e rolagem em 390×710, 320×740 e desktop.

## Round 16 — Rolagem e legibilidade
- [x] Remover a sensação de página solta/elástica introduzida pela alteração visual, preservando apenas a rolagem interna necessária e o Hoje sem rolagem.
- [x] Auditar as páginas em celular e desktop, corrigindo textos abaixo de 12 px e campos abaixo de 16 px sem alterar a identidade visual.
- [x] Garantir que rodapé, navegação, cartões e botões não se sobreponham nem fiquem cortados em nenhuma altura testada.

## Round 15 — Sincronização bidirecional de treinos
- [x] Hevy: trazer novas rotinas e treinos; enviar rotinas e treinos concluídos do Frangômetro, sem sobrescrever edições ou apagar registros.
- [x] Strava: manter importação de atividades e enviar treinos concluídos como atividades privadas de musculação; Strava não possui rotinas de séries/cargas para importar.
- [x] Sincronização somente por ação e confirmação explícitas, com identidades externas para impedir reenvio duplicado.
- [x] Regras puras, navegador e conta temporária verificados; 248 testes passaram e nenhuma chamada externa ocorreu ao abrir a tela. Escrita real em Hevy/Strava não comprovada e não foi feita sem autorização específica.

## Round 14 — Acesso ao histórico do Strava
- [x] Histórico do Strava direto em Treino, atividades salvas com data/duração/distância e leitura explícita da conta conectada; 30 atividades reais lidas sem importar ou excluir. 238 testes passaram, prévia sem erros.
- [x] Convite do Rael para conectar o Strava em Treino; botão abre conexão, não aparece em conta já conectada, conferido em 390×710.
- [x] Publicação autorizada e confirmada em frangometro.lovable.app: arquivos públicos contêm histórico e convite. Checagem básica de segurança sem achados; análise profunda anterior não atualizada.
- [x] Aviso único do Strava enviado: serviço de push aceitou 1 envio, 0 falhas; somente conta conectada com notificações ligadas, sem pausa/silêncio e dentro do limite diário. Registro de envio impede repetição desta campanha; recebimento no celular não comprovado.

## Completed
- [x] Shared objectives, arbitrary editable metrics, direction/units/deadline, dated result history/charts for primary and optional complementary plan.
- [x] Six optional templates, confirmed replacement, independent rotations/calendar and immutable plan identity on new workout snapshots; legacy workouts remain primary.
- [x] Profile, Hoje, onboarding, active workouts and Evolution integrated; four exercise progression chart modes retained.
- [x] Nutrition period averages, recorded-day balance, muscle series and previous-period session comparison; deterministic reports include actual saved workouts.
- [x] Audit existing duplicate review/undo, records, supersets, bounded plate calculator, CSV import and six sharing formats; no destructive historical conversion.
- [x] Correct narrow header overflow, reserve notice space, move neutral official Rael beside navigation and theme progress bars with shared tokens.
- [x] Authenticated test-account flow verified: objectives/results on both plans, complementary session, Evolution, sync/reload readback; five screens tested at 320/393/1280 widths; no runtime errors observed.
- [x] 133 tests across 22 files passed; current preview build OK; leaf metadata verified via shared pageHead or individual head.
- [x] Practical IP audit: production source maps already off; original-work rights notice added; no source archives in public assets; existing terms/copyright preserved; publication settings read: app not published. Editor/remix/repository permissions remain unverified.

## External blockers and explicit limits — not silently complete
- [ ] Real individual Gemini text/photo/report/Apply end-to-end check: requires a valid individual's key; no owner-funded substitute.
- [ ] Physical-device camera, install and native notification behavior: requires supported physical devices/publication; background push/offline shell not implemented.
- [ ] Complete email-delivery/recovery-link and Google OAuth end-to-end checks: require external identity/mail flows; earlier account isolation/RLS/recovery validation checks remain separate.
- [ ] Professional legal review, retention/incident procedure and supplied data/art licenses; trademark/software registration and restricted editor/remix/Git sharing review require external rights/access decisions. Total prevention of idea or browser-code copying is impossible.
- [ ] Advanced local multi-profile switching, arbitrary canvas editing, broader units/languages and automated periodization are not implemented; current account isolation, six sharing presets and two editable rotations are available.
- [x] Backup restore and malformed archive proven in browser (round C).
- [ ] Live AI-proposal mutation browser check: requires a valid individual Gemini key.

## Round A–D (14/11 evening)
- [x] A) Import from old Frangômetro (spec, port, tests, preview import+reload+reimport proof)
- [x] B) PWA manifest/icons, push-only worker, Reminders UI, tables+RLS, test send, 5-min schedule (real device delivery blocked: needs publish + physical phone)
- [x] C) Terms notice once per version; dead buttons removed; training tools + backup restore/corrupt proven in browser
- [x] D) Provisional text cleanup + sweep list

## Round 5 (14/11 night)
- [x] Single terms version line in first-use dialog
- [x] Install guide shows Android + iPhone, highlights detected device; iPhone uninstalled hides permission button
- [x] In-app reminders (água/refeição/treino) visible and working without account
- [x] Image usage audit; maos-na-cintura applied to Perfil
- [x] Import proof re-run: table, reimport 0, undo, reload

## Round 6 (14/11 night)
- [x] Hide Lovable badge on published app
- [x] Text fields: no blue outline box on tap; subtle border instead; keyboard focus kept on buttons/links/checkboxes

## Round 6 (14/11 night) — Treino mais simples
- [x] Meus registros → Relatório do Rael abre sem ficar uma janela por cima da outra
- [x] Treino reorganizado no jeito do Hevy (mais simples, sem copiar): começar rápido, rotinas em cartões, plano e histórico em abas, treino em andamento limpo
- [x] Usar os prints do Hevy enviados como referência de simplicidade (histórico em cartões com tempo, volume e exercícios)
- [x] App menos "escorregadio": sem zoom ao tocar em campos, sem tela arrastando para os lados/elástico
- [x] Fim do descanso: som de uns 3 a 5 segundos e vibração que funcione (iPhone não deixa site vibrar)

## Round 7 (14/11 noite)
- [x] Nomes dos exercícios nas rotinas importadas (aparecia código c-…)
- [x] Água em Hoje: tocar abre janela com tirar/adicionar
- [x] Sono: aumentar/diminuir livremente (menos de 6h também)
- [x] Importação: água, sono, humor e refeições não sumirem (sincronia não apagar o que ainda não subiu); reimportar recupera
- [x] Tela de abertura: no lugar de "conferindo", loading com o Rael piscando
- [x] Ícone do app: Rael apoiado no halter

## Round 8 (15/11) — Importação v3/v4
- [ ] Aceitar backup v1–v4 (app rael-fit), sem exigir campos só da v4
- [ ] Formato v3 "painel": dia-*, treino-*, perfil; sem filtro de dono
- [ ] Idempotente, reversível, relatório de ignorados com motivo; avisar campos sem destino
- [ ] Prova: arquivo real do Painel (562 itens/29 dias, 24 pesos, 24 dias água, 10 rotinas, 139 exercícios, 2 medidas, 62.048 kcal) — aguardando o arquivo; modelo v4

## Round 9 (15/11 noite)
- [x] Treino "em andamento" fantasma voltando ao abrir o app (descartar não fica)
- [x] Datas: mostrar "Hoje", "Amanhã", "Ontem" junto da data
- [x] Enviar código completo do app num arquivo (sem dependências/build/.git)

## Round 10 — Incorporar melhorias do projeto de origem (16/11)
- [x] Comparar e incorporar telas, regras, testes e imagens; preservar configuração Cloud, contas, dados, mídias existentes e endereço.
- [x] Adicionar somente estrutura isolada de conexões esportivas; não importar banco, segredos ou agenda de origem.
- [x] Conferir testes, registros autenticados/sincronia, cinco abas e imagens em celular/desktop.
- [x] Verificar segurança, salvar e solicitar publicação somente neste projeto.
- [ ] Strava real, Hevy Pro, Gemini, arquivo real Painel e celular físico: dependem de credenciais/arquivos/dispositivo externos.

- [x] Pedido durante transferência: copiar diretamente e incluir Strava/Hevy/adidas; código incorporado, credenciais Strava externas ainda necessárias.

### Provas da transferência
- 218 testes/33 arquivos passaram; build OK. Refeições de 98 kcal, água e treino 20 kg × 10 lidos em contexto novo pela mesma conta temporária; erro de null na sincronia corrigido.
- Cinco abas carregadas conferidas em 390 × 844; em 320 px há overflow horizontal herdado da origem, não bloqueia a transferência solicitada. Desktop conferido.
- .env, configuração Cloud, clientes de acesso, provider de contas, mídia e histórico anteriores preservados; nenhum banco/segredo/agenda da origem importado e nenhuma notificação/email enviada.
- Integrações incluídas: Strava requer STRAVA_CLIENT_ID/SECRET neste projeto; Hevy depende de chave Pro individual; adidas usa GPX. Cifra própria gerada sem mudar VAPID.
- Origem apenas snapshot de leitura (6a2902fa); não alterada nem publicada.

## Round 11 — Medidas e Strava
- [x] Separar braço, antebraço, coxa e panturrilha por lado no Perfil, preservando medidas antigas e permitindo salvar diretamente.
- [x] Mostrar claramente o bloqueio do Strava sem abrir uma janela vazia.
- [x] Testar medidas salvas e retorno visível do botão Strava: conta temporária, braço 31/32 cm e coxa 54/55 cm, 19 testes, sem erros de execução.
- [x] Conferir arquivo da origem sem expor valores: .env tem apenas configuração de acesso ao banco; nenhuma chave Strava. Não copiar para preservar as contas deste projeto.
- [ ] Vinculação real do Strava: depende de STRAVA_CLIENT_ID/SECRET; ausentes nos segredos deste projeto e no arquivo da origem.

## Round 11
- [ ] Strava: link de vincular continua sem abrir
- [ ] Hoje: Rael reflete o nível atual (PINTINHO / FRANGO / GALO ALFA)
- [ ] Hoje: voltar frases, interações e perguntas do Rael
- [ ] Hoje: Rael alterna poses por ações/horário e volta ao nível como padrão
- [x] Pose do momento dura ~1 min e volta ao nível
- [ ] Ícone do app: Rael sobre fundo amarelo

## Round 12 — Balanço diário e séries (17/11)
- [x] Exibir balanço ingerido vs gasto estimado, sem confundir gasto com meta alimentar.
- [x] Permitir substituir números ao tocar nos campos do treino, incluindo descanso.
- [x] Remover uma série diretamente pelo símbolo menos, preservando as outras.
- [x] Verificar registros e controles no navegador, testes e salvar alterações.
- [x] Publicação solicitada após checagem básica de segurança sem achados; conclusão da implantação não confirmada.

## Round 13 — Melhorias de frangometro-novo (17/11)
- [x] Informação acessível ao tocar no gráfico; refeição/horário visíveis; foto local com observação opcional e Analisar explícito em ambas as entradas. Testes da confirmação passaram e revisão conferida no navegador.
- [ ] Expansão ao digitar em celular físico: campos de 16px e dimensão estável conferidos no navegador; zoom/teclado do aparelho real não comprovados.
- [x] Gráfico do Hoje ampliado, sem texto redundante nem rolagem; conferido em três tamanhos de tela.
- [x] Publicação dos ajustes visuais solicitada no mesmo endereço após checagem básica sem achados; implantação ainda não confirmada.
- [x] Ajuste adicional do Hoje: nível duplicado removido, salvamento sem caixa e título/data unificados; troca de dias e ausência de rolagem conferidas em 390×710, 320×740 e 1280×1800, sem erros de execução.
- [x] Comparar e copiar somente voz/frases, balão amarelo, balanço, treino, câmera/galeria e sugestão do dia; preservar contas, dados, chaves e endereço.
- [x] Conferir tabelas Strava: sports_connections e sports_oauth_states já existem com RLS; nenhuma alteração necessária.
- [x] Executar testes e verificar os fluxos no navegador: 236 testes, conta temporária, 25,5 kg × 8, remover série intermediária, galeria sem chave, refeição 98 kcal relida; gasto 2136 e saldo -2038 com meta 2100 preservada.
- [x] Mudanças mostradas, checagem básica sem achados e publicação solicitada em frangometro.lovable.app; análise profunda antiga e implantação não confirmada.
- [x] Pedido adicional: eliminar rolagem do Hoje; conferido em 390×710, 320×740 e 1280×1800, sem excesso horizontal/vertical nem ações cobertas.
- [ ] Gemini real para sugestão/foto e câmera física: dependem de chave individual e aparelho físico; não comprovados. Nenhum endpoint de IA financiada pela origem foi copiado.
