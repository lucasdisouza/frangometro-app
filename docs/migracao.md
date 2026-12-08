# Migração Frangômetro antigo → novo (spec v1, 14/11/2026)

## 1. Origens (3 frentes) e como sai o arquivo
O app antigo é o MESMO código nas três; o arquivo de saída é o mesmo formato (`app:"rael-fit"`). localStorage é separado por endereço: cada um exporta do endereço onde usa.
| Frente | Quem | Onde exportar | Observações |
|---|---|---|---|
| Site GitHub Pages (lucasdisouza15-collab.github.io/rael-fit) | Lucas + amigos testadores (maioria) | Perfil > Seus dados > **Baixar cópia** (arquivo `frangometro-<nome>-<data>.json`) ou **Copiar tudo** | Quem tem login (Google/e-mail) toca antes em "Guardar na nuvem" |
| Painel (artefato Lucas Quest, aba Frangômetro) | só Lucas | mesmo lugar, botão **Copiar tudo** (clipboard; o CSP do artefato não baixa arquivo de forma confiável) e cola num arquivo .json no PC | Origem `"painel"`: sem perfis/ls; v3 até o Painel receber o trecho da PR #77 |
| Cloudflare Pages (frangometro-app.pages.dev) | ninguém | nada a migrar | Lucas confirmou em 14/11: sem dados exclusivos; fora do escopo (o arquivo seria o mesmo se precisasse) |
Dados na nuvem (Supabase, tabela `docs`, por usuário+perfil) aparecem no app depois do login (`sbPull`), então "Baixar cópia" logado já leva tudo. O importador novo **aceita arquivo e texto colado**.

## 2. Formato do arquivo (backup `rael-fit`, v3 ou v4)
`{app:"rael-fit", v:3|4, origem:"site"|"painel", exportado:ISO, docs:{...}, fotos:[{id,w,t,d}], lixeira:[], ls:{"frango:*":str}, perfil:{id,nome}, perfis:[{id,nome,docs}] (v4), contagens:{...} (v4), fuso:"America/Bahia" (v4)}`
`docs`: `dia-AAAA-MM-DD` (ref{cafe,almoco,lanche,jantar,ceia}[{id,key,nome,qtd,modo g|un|porcao,unG,base{kcal,p,c,g,f},src}], agua ml, peso kg, checkins[{hora,humor1-5,nota}], humor, nota, atv[{nome,min,met,kcal}], del[], _t), `treino-<id>` ({nome,rotinaId,inicio/fim epoch ms,data,ex[{eid,nome,tipo,item,series[{kg,reps,ok,tipo ""|aq|drop|falha}]}],prs,origem app|hevy|painel,ignorar}), `perfil` (nome,sexo,idade,altura cm,peso,atividade,objetivo,ajuste,metaPeso,metaData,metas,metasAuto,favs,rotinas,salvas,receitas,alimentos,exCustom,refeicoes,planoAlim,semana,med{campos,hist},sono{data:h},qhist,taf{data:{corrida m,abd,barra}},jejum*,onb,…). Fotos: IndexedDB `frango-fotos`, `d` = data URL JPEG; `w` = id do treino ou `prog:AAAA-MM-DD` (progresso).

## 3. Mapeamento → modelo neutro "migracao-v1" (ver migracao-frangometro.js)
| Antigo | Novo | Regra |
|---|---|---|
| dia.peso | pesos{data,kg} | kg, 2 casas |
| dia.agua | agua{data,ml} | total do dia (define, não soma) |
| dia.ref[m][] | refeicoes{data,refeicao,nome,quantidade,modo,kcal,p,c,g,f,base} | totais = base × fator (g: qtd/100; un: qtd×unG/100; porção: qtd) |
| dia.checkins / humor+nota | humor{data,hora,nota,texto} | sem checkins: 1 registro do dia (hora nula) |
| dia.atv | atividades | |
| perfil.sono | sono{data,horas} | |
| perfil.med | medidas.campos + registros{data,valores} | cm; campos personalizados preservados |
| treino-* | treinos{inicio,fim ISO -03:00, exercicios[series{ordem,kg,reps,tipo aquecimento/normal/drop/falha,feita}]} | `ignorar`→`contar:false` (não some) |
| perfil.rotinas / exCustom / alimentos / receitas / salvas / favs / planoAlim / refeicoes / semana | rotinas, exercicios próprios, alimentos próprios, receitas, refeições salvas, favoritos, plano alimentar, config de refeições, rotação | rotinas `taf:true` mantêm a marca |
| perfil.taf | taf{data,corrida_m,abdominal,barra} | |
| perfil dados | usuario{sexo,idade,altura_cm,objetivo,meta_peso_kg,meta_data,...} | só preenche campo VAZIO no novo; não sobrescreve onboarding já feito |
| fotos | fotos{treinoLegacyId ou progresso_data,t,dataUrl} | para storage do app novo; > 8 MB no arquivo: avisar, importar em lotes |
| ls frango:som / frango:taf-on | preferências | demais `frango:*` vão ao relatório |
**Fora de propósito:** chave de IA (`raelfit:apikey`: o testador digita de novo em Perfil > IA), avisos push, cache de modelos, treino em andamento (`ativo`), lixeira de perfis.

## 4. Regras
- **IDs/idempotência:** todo item migrado ganha `legacyId` estável `<perfil>:<docKey>:<sub>`; chave única (usuário, legacyId). Reimportar o mesmo arquivo → 0 novos. Item que já existe NÃO é sobrescrito (o editado no novo vale).
- **Duplicatas com o que já digitou no novo:** mesmo `legacyId` = igual; sem legacyId, refeição com mesma data+refeição+nome+quantidade e peso na mesma data são tratados como duplicata: pula e conta no relatório.
- **Datas/fuso:** `dia-AAAA-MM-DD` é data de calendário local e fica como está (nunca converter). Epoch ms → ISO com offset −03:00 (America/Bahia, sem horário de verão). `hora` "HH:MM" fica local.
- **Unidades:** kg, cm, ml, kcal, g (macros), horas decimais. Nada é convertido.
- **Ignorar sempre (com motivo no relatório):** dia/treino apagado; data inválida; item sem nome; **legado do dono** — o app antigo injeta os pesos de 12/10 a 03/11 (`_t=0`, dia vazio) e a medida de 19/10 (116/42/44,5/120) do Lucas em TODO aparelho (bloco "importação única 03/11"). Não são do testador; só entram com a opção "sou o Lucas" ou origem `painel`.
- **Vários perfis:** cada perfil vira uma importação separada (pergunta: importar como conta atual ou criar perfil novo, se o novo suportar).
- **Desfazer:** registra `importId` em cada item criado; desfazer remove só o que ESTA importação criou.
- **Segurança:** o arquivo contém dados de saúde e fotos; processar só no aparelho, nunca enviar para IA/terceiros; não registrar conteúdo em log.

## 5. Verificador
`node verificar-migracao.js [arquivo]` (32 checagens: contagens declaradas × migradas, valores exatos, fuso, legado do dono, outro perfil, v3 e Painel, idempotência, não sobrescrever edição, desfazer). Modelo: `frangometro-modelo-migracao.json` (sintético, 2 perfis, inclui o legado do dono de propósito).

## 6. Limites (NÃO CONFIRMADO)
- Testado só com dados sintéticos e o app real em navegador de teste; nenhum arquivo real de testador foi lido.
- Painel: exportar v4 depende de aplicar a PR #77 também no Painel; até lá sai v3 (importa igual, sem contagens).
- Quem não exportou antes de limpar o navegador perde; avisar para exportar já.

## 7. Destino no app novo (Frangômetro v2, armazenamento no aparelho + sincronia da conta)
| Modelo migracao-v1 | Onde entra no app novo | Observação |
|---|---|---|
| pesos | registro "Peso" (kg) | data às 12:00 −03:00, a data AAAA-MM-DD é preservada |
| agua | um registro "Água" com o total do dia | define o total importado; não soma de novo ao reimportar |
| refeicoes | refeição do dia + registro de calorias | horários antigos cafe/almoco/lanche/jantar → Café da manhã/Almoço/Lanche da tarde/Jantar; "ceia" cria o horário "Ceia" se não existir |
| humor | registro de humor 1–5 com hora e texto | sem hora: 12:00 |
| atividades | registro de atividade (min, kcal no detalhe) | |
| sono | registro de sono (h) | |
| medidas | campos personalizados viram medidas do Perfil; cada valor vira um registro (cm) | |
| treinos/séries | histórico de treinos; aq→W (fora do volume), drop→D, falha→F | `contar:false` fica no histórico marcado e não entra no volume |
| rotinas | rotinas; `taf:true` preservado | |
| exercícios/alimentos/receitas/refeições salvas | exercícios próprios / pratos salvos | |
| taf | testes do plano complementar | |
| fotos | fotos de progresso | |
| usuario | perfil: só campos vazios | |
| favoritos, plano alimentar, config de refeições, rotação semanal | guardados como "extras do app antigo" | **sem tela equivalente no app novo — avisado no relatório, não descartado** |

Implementação: `src/lib/migracao.ts` (regras portadas sem mudança + `aplicarNoApp`/`desfazerNoApp`), testes em `src/test/migracao.test.ts`.
