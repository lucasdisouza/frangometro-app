import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { isPrivateUser } from './private-access';

/** Diz ao app se esta conta pode ver os recursos privados. A lista nunca sai do servidor. */
export const getPrivateAccess = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const email = typeof context.claims['email'] === 'string' ? (context.claims['email'] as string) : '';
  return { allowed: isPrivateUser({ id: context.userId, email }, process.env['PRIVATE_FEATURE_USERS']) };
});
