// Recursos só do dono (Enviar ao Saúde, Vincular ao Painel). A lista fica no servidor, na variável PRIVATE_FEATURE_USERS
// (ids ou e-mails separados por vírgula). Vazia ou ausente = ninguém tem acesso (falha fechada).
export function parseAllowList(raw: string | undefined | null): string[] {
  return (raw ?? '').split(/[,;\s]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
}

export function isPrivateUser(user: { id?: string | null; email?: string | null | undefined }, raw: string | undefined | null): boolean {
  const list = parseAllowList(raw);
  if (!list.length) return false;
  const id = (user.id ?? '').toLowerCase(), email = (user.email ?? '').toLowerCase();
  return (id !== '' && list.includes(id)) || (email !== '' && list.includes(email));
}
