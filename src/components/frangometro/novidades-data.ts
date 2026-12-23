// Novidades do Rael: aparece UMA vez por pessoa a cada versão (a marca sincroniza entre aparelhos).
// Regra CONSTANTE do Lucas (reforçada em 23/12/2026: "essas novidades tem q ser constantes"):
// TODA feature/melhoria que muda o uso entra aqui, SEMPRE, no mesmo lote em que a feature sobe;
// só ajuste fino e correção de bug ficam fora. Feature sem novidade anunciada não está pronta.
// A trava é automática: src/test/novidades-constantes.test.ts reprova id repetido, versão fora de
// ordem, item sem tela de exemplo e item sem print nos dois temas (ou print/case órfão).
// Para anunciar: acrescente os itens com uma `versao` nova (maior que a última). A pessoa vê só o que ainda não viu.
// Regra do Lucas (23/12/2026): TODA novidade aparece com print/tela exemplificando (novidades-prints-claro.ts e
// novidades-prints-escuro.ts; o build emite um WebP por slide, capturas reais da tela de exemplo em novidades-tela.tsx nos dois temas;
// o slide mostra o tema atual do aparelho). Sem print nos dois temas, não anuncia.
export type Novidade = { id: string; titulo: string; texto: string; onde: string; versao: string };
const v1 = '2026-12-02'; const v2 = '2026-12-02.2'; const v3 = '2026-12-03'; const v4 = '2026-12-15'; const v5 = '2026-12-15.2'; const v6 = '2026-12-15.3'; const v7 = '2026-12-15.4'; const v8 = '2026-12-19'; const v9 = '2026-12-22'; const v10 = '2026-12-23'; const v11 = '2026-12-23.2'; const v12 = '2026-12-23.3'; const v13 = '2026-12-23.4'; const v14 = '2026-12-23.5'; const v15 = '2026-12-23.6'; const v16 = '2026-12-23.7'; const v17 = '2026-12-23.8'; const v18 = '2026-12-23.9'; const v19 = '2026-12-23.9.1'; const v20 = '2026-12-23.9.2'; const v21 = '2026-12-23.9.3'; const v22 = '2026-12-23.9.4'; const v23 = '2026-12-23.9.5'; const v24 = '2026-12-23.9.6'; const v25 = '2026-12-23.9.7'; const v26 = '2026-12-23.9.8'; const v27 = '2026-12-23.9.9'; const v28 = '2026-12-23.9.10'; const v29 = '2026-12-23.9.11'; const v30 = '2026-12-23.9.12', v31 = '2026-12-23.9.13';
const lista: Omit<Novidade, 'versao'>[][] = [[
  { id: 'falar', titulo: 'Falar a refeição', texto: 'Toca em Falar, diz o que comeu e toca em Parar. A IA separa os itens e você confere antes de lançar.', onde: 'Comer › Adicionar › Descrever ou falar' },
  { id: 'rotulo', titulo: 'Ler rótulo', texto: 'Foto da tabela nutricional da embalagem vira alimento seu, com os valores certos.', onde: 'Comer › Adicionar › Ler rótulo' },
  { id: 'codigo', titulo: 'Código de barras', texto: 'Foto do código ou digita os números: puxa os dados do produto de uma base aberta.', onde: 'Comer › Adicionar › Código de barras' },
  { id: 'taco', titulo: 'Mais de 900 alimentos', texto: 'Agora com a Tabela TACO, e a busca acha enquanto você digita, em qualquer ordem.', onde: 'Comer › Adicionar' },
  { id: 'trocar', titulo: 'Trocar exercício', texto: 'Aparelho ocupado? Eu mostro 3 que trabalham o mesmo músculo, de preferência com outro equipamento.', onde: 'Treino › ⋯ do exercício › Trocar' },
  { id: 'arrastar', titulo: 'Arrastar pra reordenar', texto: 'Segura a alça e arrasta. A lista encolhe pra você ver a ordem toda enquanto move.', onde: 'Treino › Editar rotina' },
  { id: 'plato', titulo: 'Aviso de platô', texto: 'Carga travou por 3 treinos? Eu aviso e sugiro uma semana mais leve pra destravar.', onde: 'Treino em andamento' },
  { id: 'prontos', titulo: 'Treinos prontos', texto: '5 modelos, de iniciante a ABC e em casa, pra começar com um toque.', onde: 'Treino › Rotina pronta' },
  { id: 'fotos', titulo: 'Mais fotos nos exercícios', texto: 'Mais 30 exercícios ganharam imagem mostrando o movimento.', onde: 'Treino › Biblioteca' },
  { id: 'semana', titulo: 'Resumo da semana', texto: 'Treino, comida, água e sono em poucas linhas, com um ajuste pra próxima semana.', onde: 'Evolução › Balanço' },
], [
  { id: 'objetivos', titulo: 'Objetivos com prazo e plano', texto: 'Perder 5 kg até março, correr 50 km, ganhar 2 cm de braço. Você diz quanto e até quando; eu acompanho e monto o plano.', onde: 'Hoje › Seus objetivos' },
  { id: 'fotos-prato', titulo: 'Várias fotos do prato', texto: 'Prato, sobremesa e bebida: até 3 fotos da mesma refeição, e a IA soma tudo.', onde: 'Comer › Adicionar › Foto do prato' },
  { id: 'sequencias', titulo: 'Sequências e conquistas', texto: 'Semanas seguidas treinando, dias na meta de proteína e água, e conquistas pelo caminho.', onde: 'Evolução › Balanço' },
  { id: 'comparar', titulo: 'Fotos antes e depois', texto: 'Duas fotos da mesma posição lado a lado, com o peso e as medidas de cada data.', onde: 'Evolução › Fotos › Comparar' },
  { id: 'compras', titulo: 'Lista de compras', texto: 'Sai do que você comeu na semana. Marca o que já tem e manda pro celular de quem vai ao mercado.', onde: 'Comer › Compras' },
], [
  { id: 'carga-padrao', titulo: 'Carga sobe pelo padrão', texto: 'Só sugiro mais peso depois de 2 treinos no topo das repetições, e aviso se travou. Um treino ruim não derruba.', onde: 'Treino em andamento' },
], [
  { id: 'desfazer', titulo: 'Apagou sem querer? Desfaz', texto: 'Apagar um alimento agora mostra um aviso com botão Desfazer. Um toque e ele volta pro lugar.', onde: 'Comer › registro do dia' },
  { id: 'conexoes', titulo: 'Strava e Hevy com nome e sobrenome', texto: 'A tela de conexões mostra se está conectado e os botões têm texto, sem adivinhar ícone.', onde: 'Perfil › Strava e Hevy' },
], [
  { id: 'credito-treino', titulo: 'Treino conta na meta do dia', texto: 'Metade do gasto do treino entra na meta do anel, com o valor na tela. Comer até o equilíbrio não tira ponto.', onde: 'Hoje › anel › Calorias' },
], [
  { id: 'lembretes-unicos', titulo: 'Lembrete é um só', texto: 'Uma configuração só, dentro do app e com ele fechado. O horário já nasce do seu almoço e dos dias de treino.', onde: 'Perfil › Notificações' },
  { id: 'taf-plano', titulo: 'Plano complementar / TAF', texto: 'Corrida, barra, abdominal: um segundo plano com semana e indicadores próprios, sem mexer no principal. Liga com um toque.', onde: 'Treino › Plano' },
  { id: 'onboarding-retoma', titulo: 'Parou no meio? Continua', texto: 'As perguntas iniciais guardam cada resposta: fechou, recarregou ou trocou de aparelho, volta de onde parou. Nada se perde.', onde: 'Perfil › Ajuda › Refazer as perguntas' },
], [
  { id: 'micronutrientes', titulo: 'Micronutrientes do dia', texto: 'Ferro, cálcio, potássio e mais 5, com selo de quantos itens trouxeram dado. Sem dado, sem número inventado.', onde: 'Comer › tocar no card de calorias' },
], [
  { id: 'animacoes', titulo: 'O app ganhou molas', texto: 'Botão elástico, aba que desliza, aviso que cai com peso e coração que enche de amarelo no dia bom. Aprovei no espelho.', onde: 'O app inteiro' },
  { id: 'segurar-confirmar', titulo: 'Descartar agora é segurar', texto: 'Pra descartar ou apagar treino, segura o botão até encher. Toque sem querer não apaga mais nada. Soltou antes, cancelou.', onde: 'Treino › descartar ou apagar' },
], [
  { id: 'salvar-rotina', titulo: 'Mudou o treino? Salva na rotina', texto: 'Trocou exercício ou séries? Ao finalizar, pergunto se guarda a mudança na rotina. Carga e reps do dia não disparam.', onde: 'Treino › Finalizar' },
], [
  { id: 'catalogo-completo', titulo: 'Biblioteca de exercícios completa', texto: 'Mais de 980 exercícios, todos com foto, passo a passo e dica. A busca entende voador, pec deck, pulley, serrote e hip thrust.', onde: 'Treino › Biblioteca' },
], [
  { id: 'amigos', titulo: 'Amigos no Frangômetro', texto: 'Cria seu @, amigo pede e você aceita: só então veem o feed um do outro. Peso e dieta nunca aparecem.', onde: 'Barra de baixo › Granja' },
], [
  { id: 'frangada', titulo: 'Granja: competição com amigos', texto: 'Grupo por código, desafio de 7, 21 ou 30 dias, meta semanal de cada um. Descanso conta, ranking pela % da meta.', onde: 'Barra de baixo › Granja' },
], [
  { id: 'frases-rael', titulo: 'Rael ganhou repertório', texto: 'Mais de 90 frases de meme, incentivo e provocação leve na foto, no post e na Granja. Reações cresceram também.', onde: 'Foto do treino e Barra de baixo › Granja' },
], [
  { id: 'meme-checkin', titulo: 'Meme do check-in', texto: 'Check-in vira meme do Rael: template, frase, selo e sua foto se quiser. A imagem nasce no seu aparelho.', onde: 'Barra de baixo › Granja › desafio' },
], [
  { id: 'frangada-ritmo', titulo: 'Granja com ritmo e conquistas', texto: 'Desafio pronto em um toque, ritmo sem vergonha, conquistas e resumo com no máximo 3 avisos.', onde: 'Barra de baixo › Granja' },
], [
  { id: 'foto-prova', titulo: 'Foto de prova no check-in', texto: 'Check-in de treino aceita foto opcional e dá +2 pts. Só o grupo vê, sem GPS nem metadados.', onde: 'Barra de baixo › Granja' },
], [
  { id: 'desafio-rael', titulo: 'Desafio do Rael toda semana', texto: 'Toda semana eu proponho um desafio novo pra sua Granja, e o convite já vai pronto pra mandar no WhatsApp ou Instagram.', onde: 'Barra de baixo › Granja' },
  { id: 'frangada-aba', titulo: 'Granja ganhou aba própria', texto: 'Saiu do Perfil: a Granja é a aba social na barra de baixo, com Feed, Grupos, Ranking e Amigos. Dentro dela mora a Frangada, a competição.', onde: 'Barra de baixo › Granja' },
], [
  { id: 'prints-novidades', titulo: 'Novidade agora vem com print', texto: 'Cada novidade mostra a tela de exemplo, pra você ver como fica antes de procurar no app.', onde: 'Aqui mesmo, nas Novidades do Rael' },
], [
  { id: 'origem-nutrientes', titulo: 'De onde veio esse nutriente?', texto: 'Toca em proteína, calorias ou ferro e eu mostro quais refeições trouxeram quanto, com a fatia de cada uma no dia.', onde: 'Comer › Refeições › tocar num nutriente' },
], [
  { id: 'loja-frango', titulo: 'Loja do Frango', texto: 'Whey, creatina e suplemento com preço conferido na aba Loja. Pelo meu link não custa mais e ajuda a manter o app.', onde: 'Barra de baixo › Loja' },
], [
  { id: 'calendario-granja', titulo: 'Calendário da Granja', texto: 'Cada dia do desafio mostra a foto de quem fez check-in e quem ainda não fez. Só o grupo privado vê.', onde: 'Barra de baixo › Granja › desafio' },
  { id: 'nutrientes-estimados', titulo: 'Nutrientes estimados pela refeição', texto: 'Proteína, macros e micros saem da base TACO e da IA, até nos dias antigos. Estimativa vem marcada.', onde: 'Comer › Refeições' },
  { id: 'prints-tema', titulo: 'Print no tema do seu aparelho', texto: 'A tela de exemplo das novidades agora vem clara ou escura, igual ao tema que você usa no app.', onde: 'Aqui mesmo, nas Novidades do Rael' },
], [
  { id: 'novidades-quando-quiser', titulo: 'Novidades quando você quiser', texto: 'Perdeu o aviso? Em Perfil › Novidades do Rael eu mostro as últimas de novo, sem esperar a próxima versão.', onde: 'Perfil › Novidades do Rael' },
], [
  { id: 'aceitar-amigo', titulo: 'Aceitar amigo sem espremer', texto: 'Pedido de amizade virou cartão com nome inteiro e botões grandes de Aceitar e Recusar. Nada mais fica apertado no celular.', onde: 'Barra de baixo › Granja › Amigos' },
], [
  { id: 'membros-granja', titulo: 'Quem tá na sua granja', texto: 'O cartão do grupo agora lista todo mundo que faz parte dele, com nome, @ e selo de quem é admin. Só o grupo privado vê.', onde: 'Barra de baixo › Granja › Grupos' },
], [
  { id: 'pedido-amizade-avisa', titulo: 'Pedido de amizade agora avisa', texto: 'Alguém te adicionou? Push no aparelho ativado, selo na aba Granja e faixa no app. Aceite também avisa quem pediu.', onde: 'Barra de baixo › Granja · Perfil › Notificações' },
], [
  { id: 'perfil-social', titulo: 'Perfil de quem treina com você', texto: 'Toca num amigo ou membro da granja e vê foto, bio, @ e conquistas. Só quem tem relação com a pessoa abre.', onde: 'Barra de baixo › Granja › tocar numa pessoa' },
], [
  { id: 'cutucada-rael', titulo: 'Cutucada do Rael', texto: 'Amigo parado? Cutuca: chega push e aviso no app lembrando de aparecer hoje. Máximo 1 por amigo por dia, descanso conta e dá pra desligar.', onde: 'Barra de baixo › Granja › Amigos' },
], [
  { id: 'status-do-dia', titulo: 'Status do dia na Granja', texto: 'Marca Treinei hoje, Descanso hoje ou Vou mais tarde. Manual, só de hoje, e você escolhe quem vê.', onde: 'Barra de baixo › Granja › Amigos › Meu perfil social' },
  { id: 'qr-perfil', titulo: 'Seu link e QR de perfil', texto: 'Gera seu link com QR: quem abrir vira pedido de amizade pra você aceitar. Revogou, o link morre na hora.', onde: 'Barra de baixo › Granja › Amigos › Meu perfil social' },
  { id: 'perfil-privacidade', titulo: 'Você escolhe quem vê o quê', texto: 'Status e conquistas: só amigos, amigos e granja, ou ninguém. Temporadas e convite pra grupo no perfil também.', onde: 'Barra de baixo › Granja › Amigos › Meu perfil social' },
], [
  { id: 'foto-convite', titulo: 'Sua foto na granja', texto: 'Sem foto, amigo e grupo só veem suas iniciais. Agora a Granja convida a pôr a foto num toque, e avisa se a foto do Perfil não subiu.', onde: 'Barra de baixo › Granja' },
], [
  { id: 'granja-loja-rapidas', titulo: 'Granja e Loja sem esperar', texto: 'Abriu, já aparece: última lista na hora, esqueleto no formato da tela e busca aquecida antes do toque.', onde: 'Barra de baixo › Granja e Loja' },
], [
  { id: 'app-rapido', titulo: 'App mais rápido em todas as telas', texto: 'Cada aba carrega só o que precisa, e o Papo só acorda quando você chama.', onde: 'O app inteiro' },
]];
const versoes = [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10, v11, v12, v13, v14, v15, v16, v17, v18, v19, v20, v21, v22, v23, v24, v25, v26, v27, v28, v29, v30, v31];
export const novidades: Novidade[] = lista.flatMap((l, i) => l.map(n => ({ ...n, versao: versoes[i]! })));
export const NOVIDADES_VERSAO = versoes.at(-1)!;
/** O que a pessoa ainda não viu: tudo das versões depois da marca dela. */
/** Compara versões por número, nunca como texto: '2026-12-23.9.3' > '2026-12-23.9.2' > '2026-12-23.9'. */
export const comparaVersaoNovidades = (a: string, b: string): number => {
  const pa = a.split(/[.-]/), pb = b.split(/[.-]/);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (Number(pa[i]) || 0) - (Number(pb[i]) || 0); if (d) return d; }
  return 0;
};
const versaoMaior = (a: string, b: string) => comparaVersaoNovidades(a, b) > 0;
export const novidadesNovas = (seen: string) => novidades.filter(n => !seen || versaoMaior(n.versao, seen));

/** Últimas versões, para rever em Perfil › Novidades do Rael mesmo já tendo visto (ou perdido) o aviso. */
export const novidadesUltimas = () => { const ultimas = new Set(versoes.slice(-4)); return novidades.filter(n => ultimas.has(n.versao)); };

// Quem acabou de chegar não vê "novidades": tudo é novo. Marca como visto sem mostrar.
// Mas quem já tem marca antiga é usuário antigo (ex.: onboarding ainda sincronizando
// na abertura): nunca marcar em silêncio por cima dela, senão o lote novo some sem aparecer.
export function novidadesState(seen: string, onboardedAtStart: boolean, onboarded: boolean, consent: boolean): 'mostrar' | 'marcar' | 'nada' {
  if (seen && comparaVersaoNovidades(seen, NOVIDADES_VERSAO) >= 0) return 'nada'; // marca futura/estranha não vira beco de 0 novidades
  if (!onboardedAtStart) {
    if (!onboarded) return 'nada'; // espera o onboarding terminar/sincronizar, sem marcar nada
    return seen ? (consent ? 'mostrar' : 'nada') : 'marcar';
  }
  return consent ? 'mostrar' : 'nada';
}
