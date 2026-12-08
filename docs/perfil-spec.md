# Perfil em grupos (spec curta)

Problema: o Perfil tinha cartões soltos, um botão "Conta e preferências" e, lá dentro, campos de edição misturados (e-mail, sincronizar, sair, nome, metas, 14 botões).

## Tela principal (sem campos de edição)
Cabeçalho: foto, nome, e-mail (ou "Você não entrou") e estado do salvamento.
Grupos em lista; cada linha = ícone, título curto, valor atual à direita, seta.
- **Conta**: Meus dados (nome), Conta e salvamento (e-mail, Salvar agora, Sair).
- **Metas e objetivos**: Metas diárias, Metas do corpo, Refeições do dia.
- **Treino e aplicativos**: Strava e Hevy.
- **Avisos**: Notificações (uma linha por tipo, com "Ligado · hora").
- **Dados**: Cópia e importação (baixar, restaurar, Hevy, app antigo), Privacidade (apagar).
- **App**: Aparência (tema e estilo), Rael e IA.
- **Sobre**: Ajuda, Sobre e termos.

## Regras
- Edição só dentro de cada tela (tela cheia do #34). Nada de campo solto na principal.
- Rótulos em português simples; ajuda mínima.
- Não inventei ajustes que o app não tem (unidades, descanso padrão): ficam fora até existirem.
- Verificador: `scripts/verify-overflow.cjs` (corte) e `scripts/verify-perfil.cjs` (grupos, persistência após recarregar), em 390x844 e 360x640.
