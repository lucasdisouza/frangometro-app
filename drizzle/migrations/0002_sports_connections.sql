CREATE TABLE public.sports_connections (user_id uuid NOT NULL, provider text NOT NULL CHECK (provider IN ('strava','hevy')), credential_ciphertext text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, provider));
GRANT ALL ON public.sports_connections TO service_role;
ALTER TABLE public.sports_connections ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.sports_oauth_states (state_hash text PRIMARY KEY, user_id uuid NOT NULL, origin text NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.sports_oauth_states TO service_role;
ALTER TABLE public.sports_oauth_states ENABLE ROW LEVEL SECURITY;