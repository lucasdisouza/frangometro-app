# Spec: falas e imagens do Rael

## Decisões
1. **Sem personalização de tom.** Saem: seletor de personalidade (Ácido/Motivador/Zen/Carinhoso/Fofoqueiro), "Tom do Papo com o Rael" (2 lugares), `personality` no contexto da IA. O padrão único é a voz do Rael: humor ácido inclusivo, pintinho/frango/galo alfa, sarcasmo contra sofá/preguiça/ele mesmo, nunca contra corpo, peso ou pessoa. Sem culpa/vergonha. O modo de apoio (humor muito baixo / sinal de risco, CVV 188) continua e não tem piada. Valor antigo guardado em `personality` é ignorado.
2. **Cenários** (`rael-scenes.ts`): madrugada, manhã, tarde, noite, segunda, sexta, sábado, domingo, café pendente, água baixa/ok, refeição, proteína, passou da meta, meta batida, treino pendente/feito, descanso, peso, sequência (3/7/10/30), sumiço, volta, tela vazia, cardio, recorde. Cada um com 8+ frases e um conjunto de imagens (3+).
3. **Rotação sem repetir seguido** (`rael-rotation.ts`): fala e imagem nunca iguais às últimas N (N=min(3, tamanho-1)). Histórico guardado em `localStorage` (`frangometro:rael-rotation`) e sobrevive a recarregar. Cenário também não repete o anterior quando há outro elegível.
4. **Imagens**: as 26 do banco (`rael-images.ts`) entram no rodízio, inclusive as que não eram usadas (correndo, medindo, no-celular, surpreso, comemorando-com-confete, olhando-de-lado, maos-na-cintura...). Arte não é alterada.
5. **Hoje**: a imagem do momento passa a ficar (não volta ao nível após 60 s); novo sorteio ao abrir e a cada 20 min. A forma do nível (pintinho/frango/galo) continua no selo ao lado. Sem rolagem, mesmo layout.
6. Pergunta ativa, reação a ação, apoio e cobrança continuam com prioridade sobre o cenário.

## Verificação
Testes com dados reais do banco: sem personalidade exportada; todo cenário ≥8 frases e ≥3 imagens, todas existentes; 500 sorteios seguidos sem repetir fala/imagem consecutiva; histórico gravado e relido (reload simulado) continua sem repetir; nenhuma frase com termos proibidos (culpa, vergonha, shape, gordo...).
