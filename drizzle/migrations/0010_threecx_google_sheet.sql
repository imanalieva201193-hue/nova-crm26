CREATE TABLE public.threecx_settings (id int PRIMARY KEY DEFAULT 1 CHECK (id = 1), sheet_url text, last_sync_at timestamptz, last_status text, last_error text, rows_total int NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.threecx_calls (call_key text PRIMARY KEY, call_time timestamptz, direction text, from_number text, to_number text, phone_key text, agent text, status text, duration_sec int, talk_sec int, synced_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX threecx_calls_time_idx ON public.threecx_calls(call_time);
GRANT SELECT ON public.threecx_settings TO authenticated; GRANT ALL ON public.threecx_settings TO service_role;
GRANT SELECT ON public.threecx_calls TO authenticated; GRANT ALL ON public.threecx_calls TO service_role;
ALTER TABLE public.threecx_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threecx_calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "leaders read" ON public.threecx_settings FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "leaders read" ON public.threecx_calls FOR SELECT TO authenticated USING (public.is_admin());