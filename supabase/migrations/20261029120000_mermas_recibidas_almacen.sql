create table if not exists public.mermas_almacen (
  id uuid primary key default gen_random_uuid(),
  numero_lote text not null check (char_length(trim(numero_lote)) between 1 and 80),
  tipo text not null check (
    tipo in ('Caída de mesa', 'Para deshidratado', 'Verde/sin color', 'Cáscara')
  ),
  cantidad_kg numeric(14, 3) not null check (cantidad_kg > 0),
  registrado_por text not null,
  created_at timestamptz not null default now()
);

create index if not exists mermas_almacen_created_at_idx
  on public.mermas_almacen (created_at desc);

create index if not exists mermas_almacen_lote_tipo_idx
  on public.mermas_almacen (numero_lote, tipo, created_at desc);

alter table public.mermas_almacen enable row level security;
revoke all on public.mermas_almacen from anon, authenticated;
grant all on public.mermas_almacen to service_role;
