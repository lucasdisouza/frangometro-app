<div align="center">

# 🐥 Frangômetro

**Dieta e treino com um pintinho de massinha que cobra você, sem vergonha e sem machismo.**

<sub>Rael, o mascote, tem humor ácido, inclusivo e zero papo de "corpo ideal".</sub>

`TypeScript` · `TanStack Start` · `React` · `Supabase` · `Cloudflare Workers`

**Status:** versão de teste, em evolução.

</div>

---

## O que é

O Frangômetro junta o que eu usava em apps separados: diário de alimentação e registro de treino. Quem acompanha tudo é o **Rael**, um pintinho 3D de massinha com opinião própria.

## O que ele faz

- **Refeições:** registra por busca, por texto ou por **foto analisada por IA**, com calorias e macros por refeição. As refeições são editáveis e dá para ajustar a refeição de destino.
- **Treino:** rotinas e exercícios, séries com carga, descanso com aviso, calendário e progressão de carga. Importa o que veio do **Strava** e do **Hevy**.
- **Evolução:** peso, medidas, humor e gráficos por período.
- **Avisos:** lembretes (Web Push) de fim de descanso, mesmo com a tela bloqueada.
- **Privacidade:** cada pessoa só enxerga os próprios dados (RLS no Supabase). A chave de IA é individual e fica no aparelho.

## Identidade

- Pintinho / frango / galo alfa, humor ácido e inclusivo.
- Amarelo pastel `#F6E58D` como cor única da marca, preto e branco. Sem laranja.
- Interface pensada para celular, sem tela cortada e sem rolagem desnecessária.

## Stack

| Camada | Tecnologia |
|---|---|
| App | TanStack Start, React, TypeScript, Tailwind, Radix UI |
| Dados e login | Supabase (Postgres, Auth, RLS) |
| Hospedagem | Cloudflare Workers |
| Avisos | Web Push + QStash |
| Testes | Vitest |

## Rodando localmente

```sh
bun install
bun run dev      # servidor de desenvolvimento
bun run test     # testes
bun run build    # build de produção
```

O app usa variáveis públicas do Supabase (`VITE_SUPABASE_*`, em `.env`). Segredos de servidor (service role, VAPID, QStash, Strava) **não** ficam no repositório: são configurados no ambiente de deploy. Veja [`docs/deploy-cloudflare.md`](docs/deploy-cloudflare.md).

## Direitos

Código, mascote **Rael**, arte, textos, design e o nome **Frangômetro** são de Lucas de Souza. **Todos os direitos reservados**: ver o aviso em [`COPYRIGHT.md`](COPYRIGHT.md). Ver o código aqui não dá permissão de copiar, redistribuir ou usar comercialmente.

## Contato

Perfil: [@lucasdisouza](https://github.com/lucasdisouza)
