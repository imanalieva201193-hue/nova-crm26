ALTER TABLE public.altegio_locations ADD COLUMN branch_codes text[] NOT NULL DEFAULT '{}';
UPDATE public.altegio_locations SET branch_codes = ARRAY[branch_code] WHERE branch_code IS NOT NULL;
COMMENT ON COLUMN public.altegio_locations.branch_codes IS 'Selected CRM branch options; branch_code remains the primary branch used by record ingestion.';