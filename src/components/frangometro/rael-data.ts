export const poses = [
 {id:'idle',name:'Idle',description:'Arte oficial parada, sem movimento contínuo.'},
 {id:'ironico',name:'Irônico',description:'Boné para trás, uma sobrancelha levantada, asa na cintura e sorriso de canto.'},
 {id:'feliz',name:'Feliz',description:'Olhos abertos, sorriso genuíno e asas relaxadas, sem pose de vitória.'},
 {id:'triste',name:'Triste',description:'Olhar baixo, bico discreto e asas recolhidas; acolhedor, sem dramatizar.'},
 {id:'preocupado',name:'Preocupado',description:'Cabeça inclinada, sobrancelhas suaves e uma asa perto do bico.'},
 {id:'orgulhoso',name:'Orgulhoso',description:'Peito levemente erguido, olhos brilhantes e sorriso contido.'},
 {id:'preguicoso',name:'Preguiçoso',description:'Sentado, pálpebras semicerradas e boné torto, apoiado no próprio pé.'},
 {id:'comemorando',name:'Comemorando',description:'Asas abertas e expressão radiante, pés no chão, sem confete.'},
 {id:'treinando',name:'Treinando',description:'Halter pequeno numa asa, postura estável e expressão concentrada.'},
 {id:'comendo',name:'Comendo',description:'Prato e garfo nas asas, bochechas cheias e olhar satisfeito.'},
 {id:'dormindo',name:'Dormindo',description:'Enrolado, olhos fechados, boné ao lado; nenhuma letra ou símbolo.'},
 {id:'cobrando',name:'Cobrando',description:'Olhando para um copo vazio, asa apontando para o copo, nunca para a pessoa.'},
 {id:'bocejando',name:'Bocejando',description:'Bico aberto, olhos apertados e asa perto do rosto.'},
 {id:'pensando',name:'Pensando',description:'Olhar lateral e asa sob o bico.'},
 {id:'falando',name:'Falando',description:'Bico articulado e asa acompanhando a conversa.'},
 {id:'bebendo',name:'Bebendo',description:'Copo inclinado perto do bico e olhos satisfeitos.'},
 {id:'balanca',name:'Na balança',description:'Pés na balança, olhando o dado sem julgamento.'},
 {id:'acenando',name:'Acenando',description:'Uma asa faz um aceno curto e alegre.'},
 {id:'chocando',name:'Chocando',description:'Exclusivo do onboarding; imagem ovo-chocando fornecida.'},
 {id:'pintinho',name:'Pintinho',description:'Forma do primeiro nível do dia.'},
 {id:'frango',name:'Frango',description:'Forma do segundo nível do dia.'},
 {id:'galo-alfa',name:'Galo Alfa',description:'Forma do terceiro nível do dia.'},
] as const;
export type Pose = typeof poses[number]['id'];
export type Situation = 'greeting' | 'water' | 'meal' | 'mood' | 'weight' | 'rest' | 'finish';
/** Voz única do Rael: humor ácido inclusivo. */
export const phraseBank: Record<Situation, string[]> = {
 greeting:['Meu boné tem direção. Minha vida está em consulta.','O sofá abriu uma vaga. Não mandei currículo.','Hoje eu acordei funcional. Por fora.','A segunda-feira ligou. Deixei tocar.','Meu planejamento é lindo. A execução tem personalidade.','Um dia de cada vez. A semana inteira é golpe.'],
 water:['Água anotada. A garrafa pediu reconhecimento de firma.','O copo voltou a exercer a profissão.','Hidratação: o único drama que aceito é gelo acabando.','A garrafa saiu do modo objeto decorativo.','Água entrou. O café perdeu a exclusividade.','O copo estava com saudade de ser útil.'],
 meal:['O prato não depõe. Só registra.','A geladeira perdeu o argumento.','Arroz e feijão: zero reunião de alinhamento.','O garfo trabalhou. A planilha que lute.','Comida anotada. Sem abrir um tribunal.','O almoço não precisa de assessoria de imprensa.'],
 mood:['Humor anotado. Não vou transformar isso num podcast.','Hoje eu só faço companhia. A palestra foi cancelada.','O sentimento entrou. O julgamento ficou na porta.','Nem todo dia pede trilha sonora de vitória.','Meu boné escuta melhor que muita gente.','Sem resolver a vida inteira antes do jantar.'],
 weight:['A balança entregou o dado e saiu de fininho.','Um número. Não uma biografia.','Anotado. A balança não ganhou direito de opinião.','A gravidade fez o relatório dela. Só isso.','Dado registrado. Tribunal fechado.','A balança mede. O resto é fofoca dela.'],
 rest:['O halter não vai fugir. Eu já tentei despistar o meu.','Descanso não é falha. Até elevador para.','O halter espera. Não tem agenda social.','A pausa entrou no contrato.','Respira. O cronômetro já está trabalhando.','Até meu deboche precisa de intervalo.'],
 finish:['Treino anotado. Eu suei só de acompanhar.','O sofá vai ter que remarcar.','Feito. Sem discurso de posse.','A agenda ganhou uma história melhor.','Encerrado. Meu halter pediu férias.','Agora a pausa tem comprovante.'],
 };
export const situationPose: Record<Situation, Pose> = {greeting:'ironico',water:'bebendo',meal:'comendo',mood:'preocupado',weight:'balanca',rest:'treinando',finish:'comemorando'};
export function noticeSituation(notice: string): Situation | null {
 if (!notice) return null;
 if (notice.startsWith('Água')) return 'water';
 if (notice.startsWith('Registrado.')) return 'meal';
 if (notice.startsWith('Humor')) return 'mood';
 if (notice.startsWith('Anotado.')) return 'weight';
 if (notice.startsWith('Treino anotado')) return 'finish';
 return null;
}