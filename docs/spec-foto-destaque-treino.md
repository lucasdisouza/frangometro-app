# Spec: foto como destaque do treino (estilo Hevy)

Base: `main` (sem depender dos PRs #44-#53). Toca só 3 pontos de `electric-training.tsx` (card "Último treino", folha de detalhe) e 1 linha em `workout-photo.tsx`; o resto é arquivo novo (`workout-cover.tsx`).

## Comportamento
1. A foto escolhida na tela "Foto do treino" (aba Foto) vira o destaque daquele treino, guardada reduzida (lado maior 1080 px, JPEG) só neste aparelho (chave `workout-covers`, no máximo 30 treinos; não vai para a nuvem).
2. Card "Último treino": com foto, aparece a foto em largura total (4:3), tocável para abrir o detalhe.
3. Detalhe do treino: métricas (duração, volume, séries) → foto em largura total → painel de vidro fosco com notas e exercícios. Ao rolar, a foto vira fundo desfocado e escurecido atrás do cabeçalho fixo (voltar/fechar), e os exercícios passam por cima.
4. Sem foto: nada muda, só um convite discreto "Adicionar foto" no detalhe (abre a galeria/câmera direto). Com foto: "Trocar" e "Remover".
5. Identidade: amarelo pastel, preto, bordas finas; sem telas cortadas (390x844 e 360x640).

## Verificador
`scripts/verify-foto-destaque.cjs`: semeia treino + foto, recarrega (persistência), confere card, detalhe, fundo ao rolar (opacidade sobe), overflow horizontal e botões visíveis nos 2 tamanhos, e tira prints antes/depois.
