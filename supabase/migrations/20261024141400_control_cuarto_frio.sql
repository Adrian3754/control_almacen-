alter table public.sorteos_fruta
  add column if not exists javas_iniciales integer not null default 0
    check (javas_iniciales >= 0),
  add column if not exists javas_disponibles integer not null default 0
    check (javas_disponibles >= 0);

create table if not exists public.movimientos_cuarto_frio (
  id uuid primary key default gen_random_uuid(),
  sorteo_id uuid not null references public.sorteos_fruta(id) on delete cascade,
  javas integer not null check (javas > 0),
  motivo text,
  registrado_por text not null,
  created_at timestamptz not null default now()
);

create index if not exists movimientos_cuarto_frio_sorteo_created_idx
  on public.movimientos_cuarto_frio (sorteo_id, created_at desc);

alter table public.movimientos_cuarto_frio enable row level security;
revoke all on public.movimientos_cuarto_frio from anon, authenticated;
grant all on public.movimientos_cuarto_frio to service_role;

create or replace function public.registrar_salida_cuarto_frio(
  p_sorteo_id uuid,
  p_javas integer,
  p_motivo text,
  p_registrado_por text
)
returns table (javas_disponibles integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_primera_tarima uuid;
  v_saldo integer;
begin
  if p_javas is null or p_javas <= 0 then
    raise exception 'CANTIDAD_INVALIDA';
  end if;

  perform pg_advisory_xact_lock(hashtext('control_cuarto_frio_fifo'));

  select s.id
    into v_primera_tarima
    from public.sorteos_fruta s
    where s.javas_disponibles > 0
    order by s.fecha_recepcion asc, s.created_at asc, s.id asc
    limit 1
    for update;

  if v_primera_tarima is null then
    raise exception 'TARIMA_NO_DISPONIBLE';
  end if;

  if p_sorteo_id <> v_primera_tarima and nullif(trim(coalesce(p_motivo, '')), '') is null then
    raise exception 'FIFO_MOTIVO_REQUERIDO';
  end if;

  update public.sorteos_fruta s
    set javas_disponibles = s.javas_disponibles - p_javas
    where s.id = p_sorteo_id
      and s.javas_disponibles >= p_javas
    returning s.javas_disponibles into v_saldo;

  if not found then
    if exists (select 1 from public.sorteos_fruta s where s.id = p_sorteo_id and s.javas_disponibles > 0) then
      raise exception 'SALDO_INSUFICIENTE';
    end if;
    raise exception 'TARIMA_NO_DISPONIBLE';
  end if;

  insert into public.movimientos_cuarto_frio (sorteo_id, javas, motivo, registrado_por)
    values (p_sorteo_id, p_javas, nullif(trim(coalesce(p_motivo, '')), ''), p_registrado_por);

  return query select v_saldo;
end;
$$;

revoke all on function public.registrar_salida_cuarto_frio(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.registrar_salida_cuarto_frio(uuid, integer, text, text) to service_role;
