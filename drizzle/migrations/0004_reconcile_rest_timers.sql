CREATE TABLE IF NOT EXISTS public.rest_timers (
  user_id uuid PRIMARY KEY,
  due_at timestamptz NOT NULL,
  sent boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rest_timers_due_idx ON public.rest_timers (due_at) WHERE sent = false;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rest_timers TO authenticated;
GRANT ALL ON public.rest_timers TO service_role;
ALTER TABLE public.rest_timers ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='rest_timers' AND policyname='own rest timer') THEN
    CREATE POLICY "own rest timer" ON public.rest_timers FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;