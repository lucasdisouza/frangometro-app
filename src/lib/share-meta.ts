// Prévia de compartilhamento (WhatsApp, Telegram, redes). Os crawlers não executam JavaScript:
// estas tags saem no HTML do servidor via head() de cada rota. URL absoluta em https.
export const SITE_URL = "https://frangometro.frangometro.workers.dev";
export const SHARE_IMAGE = `${SITE_URL}/og-frangometro.png?v=9`;
export const HOME_TITLE = "Frangômetro — um pouco menos frango, todo dia";
export const HOME_DESCRIPTION = "Seu dia de alimentação, treino e autocuidado, sem neura. Com o Rael, seu pintinho.";

export const shareMeta = [
  { property: "og:site_name", content: "Frangômetro" },
  { property: "og:locale", content: "pt_BR" },
  { property: "og:image", content: SHARE_IMAGE },
  { property: "og:image:type", content: "image/png" },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:image:alt", content: "Rael, o pintinho do Frangômetro, em fundo amarelo pastel" },
  { name: "twitter:card", content: "summary_large_image" },
  { name: "twitter:image", content: SHARE_IMAGE },
];
