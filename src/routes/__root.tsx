import { RaelPapoProvider } from '@/components/frangometro/rael-chat';
import { TestRelease } from '@/components/frangometro/test-release';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { HOME_DESCRIPTION, HOME_TITLE, shareMeta } from "../lib/share-meta";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { CHUNK_RELOAD_KEY, isChunkLoadError, shouldAutoReload } from "../lib/chunk-error";
import { FrangoProvider } from "@/components/frangometro/state";
import { CloudProvider, useCloud } from "@/components/frangometro/cloud-provider";
import { SplashScreen } from "@/components/frangometro/splash-screen";
import { RaelEmpty } from "@/components/frangometro/rael-empty";

const FONTS_URL = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Plus+Jakarta+Sans:ital,wght@0,400;0,600;0,700;1,400&display=swap";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <RaelEmpty image="surpreso" size="lg">
          <h1 className="text-xl font-semibold text-foreground">Essa página fugiu do galinheiro</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Não achei o que você procurava. O endereço pode estar errado ou a página mudou de lugar.
          </p>
        </RaelEmpty>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const chunkVelho = isChunkLoadError(error);
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    if (!chunkVelho) return;
    try {
      const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY));
      if (shouldAutoReload(last || null, Date.now())) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
        window.location.reload();
      }
    } catch { /* sem sessionStorage, fica o botão */ }
  }, [error, chunkVelho]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <RaelEmpty image="preocupado" size="lg">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            {chunkVelho ? "Atualizando o Frangômetro" : "Essa tela não carregou"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {chunkVelho ? "Saiu versão nova e seu aparelho ainda estava com a antiga. Recarregando pra pegar a nova…" : "Meu boné travou por um instante. Tente de novo ou volte ao início."}
          </p>
        </RaelEmpty>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              if (chunkVelho) { window.location.reload(); return; }
              router.invalidate();
              reset();
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Tentar de novo
          </button>
          <a
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Voltar ao início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Prévia de compartilhamento: imagem única da marca (share-meta.ts), igual em todas as rotas.
    meta: [
      { charSet: "utf-8" },
      { name: "author", content: "Lucas de Souza Nunes" },
      { name: "copyright", content: "© 2026 Lucas de Souza Nunes. Todos os direitos reservados." },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Frangômetro" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { title: HOME_TITLE },
      { name: "description", content: HOME_DESCRIPTION },
      { property: "og:title", content: HOME_TITLE },
      { property: "og:description", content: HOME_DESCRIPTION },
      { property: "og:type", content: "website" },
      ...shareMeta,
      { name: "theme-color", content: "#F6E58D" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png?v=rael-amarelo", type: "image/png" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png?v=rael-amarelo" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{__html:"try{var t=JSON.parse(localStorage.getItem('frangometro:v2:theme')||'\"auto\"');var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.mode=d?'dark':'light';}catch(e){}"}}/>
        {/* Chunk velho também pode falhar antes do app montar (index/CSS 404 no deploy):
            recarrega uma vez, mesma trava de 60s do chunk-error.ts. */}
        <script dangerouslySetInnerHTML={{__html:"try{addEventListener('error',function(e){var el=e&&e.target;var src=el&&(el.src||el.href);if(!src||src.indexOf('/assets/')<0)return;var k='frangometro:chunk-reload-at';var last=Number(sessionStorage.getItem(k)||0);if(Date.now()-last<60000)return;sessionStorage.setItem(k,String(Date.now()));setTimeout(function(){location.reload();},1500);},true);}catch(e){}"}}/>
        <HeadContent />
        {/* Fontes entram sem bloquear a tela: link de CSS externo no head deixa o app BRANCO até carregar (sinal fraco no iPhone). */}
        <script dangerouslySetInnerHTML={{__html:"try{var l=document.createElement('link');l.rel='stylesheet';l.href='"+FONTS_URL+"';document.head.appendChild(l);}catch(e){}"}}/>
      </head>
      <body>
        {children}
        <TestRelease />
        <div hidden dangerouslySetInnerHTML={{__html:'<!-- © 2026 Lucas de Souza Nunes. FRANGÔMETRO. Todos os direitos reservados. Versão de teste. -->'}}/>
        <Scripts />
      </body>
    </html>
  );
}

function SyncedApp() {
  // Cada puxada da nuvem remonta o app para que tudo releia o que chegou.
  const { generation, authReady, syncState } = useCloud();
  // Abertura tem teto: conta/nuvem travadas nunca deixam a tela presa (preta
  // no tema escuro). Passou do teto, abre com os registros do aparelho.
  const [splashExpired, setSplashExpired] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSplashExpired(true), 6000);
    return () => clearTimeout(t);
  }, []);
  if (!splashExpired && (!authReady || syncState === 'buscando')) return <SplashScreen />;
  return <FrangoProvider key={generation}><RaelPapoProvider><Outlet /></RaelPapoProvider></FrangoProvider>;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <CloudProvider><SyncedApp /></CloudProvider>
    </QueryClientProvider>
  );
}
