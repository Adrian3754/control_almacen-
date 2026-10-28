alter table public.sorteos_fruta
  add column if not exists en_cuarto_frio boolean not null default true,
  add column if not exists salida_cuarto_frio_at timestamptz;

create index if not exists sorteos_fruta_cuarto_frio_idx
  on public.sorteos_fruta (fecha_recepcion asc, created_at asc)
  where en_cuarto_frio = true;
