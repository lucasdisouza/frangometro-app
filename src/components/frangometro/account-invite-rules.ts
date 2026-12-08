// Convite para criar conta: só para quem usa sem conta e já tem o que perder.
export const INVITE_MIN_RECORDS = 3;
export const INVITE_PAUSE_MS = 14 * 24 * 60 * 60 * 1000;

export function shouldInviteAccount({ signedIn, records, dismissedAt, now }: { signedIn: boolean; records: number; dismissedAt: number | null; now: number }): boolean {
  if (signedIn || records < INVITE_MIN_RECORDS) return false;
  return dismissedAt === null || now - dismissedAt >= INVITE_PAUSE_MS;
}
