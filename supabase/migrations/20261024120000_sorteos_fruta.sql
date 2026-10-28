create table if not exists public.sorteos_fruta (
  id uuid primary key default gen_random_uuid(),
  registro_corte_id uuid references public.registro_cortes(id) on delete set null,
  numero_lote text not null check (char_length(trim(numero_lote)) between 1 and 80),
  fecha_recepcion date not null,
  numero_tarima text not null check (char_length(trim(numero_tarima)) between 1 and 60),
  cantidad_kg numeric(14, 3) not null check (cantidad_kg > 0),
  registrado_por text not null,
  created_at timestamptz not null default now()
);

create index if not exists sorteos_fruta_created_at_idx
  on public.sorteos_fruta (created_at desc);

alter table public.sorteos_fruta enable row level security;
revoke all on public.sorteos_fruta from anon, authenticated;
grant all on public.sorteos_fruta to service_role;
