// Binding do Worker (Durable Object do alarme de descanso) só existe em
// produção no Cloudflare; em dev o import dinâmico falha e cai na reserva.
declare module 'cloudflare:workers' {
  export const env: Record<string, unknown>;
}
