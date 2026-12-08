-- Smart Transaction · advisor do Supabase: funções sem search_path fixo
alter function public.set_updated_at() set search_path = pg_temp;
alter function public.stock_movements_immutable() set search_path = pg_temp;
alter function public.segment_categories(text) set search_path = pg_temp;
