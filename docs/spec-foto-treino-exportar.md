# Spec: Foto do treino — Baixar / Postar foto dando erro

Sintoma (iPhone, Story 9:16, com foto + Rael + frase): a prévia aparece, mas Baixar/Postar mostra "Não consegui gerar a imagem."
O `catch` antigo engolia o erro real, então a causa não aparecia.

## Hipóteses (todas tratadas)
1. Canvas "tainted" por imagem do Rael vinda de outra origem (CDN/redirect sem CORS): prévia ok, `toBlob` lança SecurityError.
2. Memória no iOS Safari: foto da galeria de 12 MP+ decodificada inteira + canvas 1080x1920; `toBlob` devolve `null`.
3. `toBlob` null/indisponível sem plano B.
4. `navigator.share` com arquivo após espera assíncrona (NotAllowedError) caindo no download sem tratamento.

## Comportamento novo
- Foto da galeria é reduzida ao carregar (lado maior <= 2400 px) e respeita a orientação EXIF; menos memória no iOS.
- Rael é carregado via fetch -> blob local (sempre mesma origem, nunca contamina o canvas). Se o fetch falhar, tenta `crossOrigin=anonymous`; se ainda falhar, avisa que o Rael não carregou e exporta sem ele (em vez de falhar).
- Exportar: `toBlob` JPEG; se vier null, `toDataURL`; se falhar, refaz em 75% e 50% do tamanho.
- Postar: compartilha o arquivo; se o aparelho recusar, baixa. Cancelar não é erro.
- Mensagem de erro diz a causa (imagem de outra origem, memória, formato não suportado) e o código técnico curto em letra pequena.
- Visual (tema amarelo pastel, layout, telas sem corte) não muda.

## Verificador (scripts/verify-foto-treino.cjs)
Chromium, 390x844 e 360x640: para Feed 4:5, Feed 1:1 e Story, com/sem foto (foto grande 4000x3000 gerada), com/sem Rael: clica Baixar e Postar, exige arquivo JPEG com as dimensões certas (1080x1350/1080/1920) e nenhum erro na tela; checa overflow horizontal e botões visíveis. Também simula `toBlob` nulo e Rael cross-origin para provar os planos B.
NÃO coberto: iPhone real / WebKit (não há WebKit no ambiente). Precisa de teste do Lucas no iPhone.
