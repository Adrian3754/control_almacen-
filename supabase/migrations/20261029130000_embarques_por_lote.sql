create table if not exists public.embarque_detalles (
  id uuid primary key default gen_random_uuid(),
  embarque_id uuid not null references public.embarques(id) on delete cascade,
  numero_lote text not null check (char_length(trim(numero_lote)) between 1 and 80),
  cantidad_cajas integer not null check (cantidad_cajas > 0),
  cantidad_kg numeric(14, 3) not null check (cantidad_kg > 0),
  created_at timestamptz not null default now(),
  unique (embarque_id, numero_lote)
);

create index if not exists embarque_detalles_lote_idx
  on public.embarque_detalles (numero_lote);

alter table public.embarque_detalles enable row level security;
revoke all on public.embarque_detalles from anon, authenticated;
grant all on public.embarque_detalles to service_role;

create or replace function public.registrar_embarque_con_detalle(
  p_fecha_embarque date,
  p_cantidad_palets integer,
  p_detalle_lotes jsonb,
  p_destino text,
  p_registrado_por text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_embarque_id uuid;
  v_lotes text[];
  v_total_cajas bigint;
  v_detalle record;
  v_kilos_produccion numeric(14, 3);
  v_mermas numeric(14, 3);
  v_embarques_previos numeric(14, 3);
  v_kilos_solicitados numeric(14, 3);
begin
  if p_fecha_embarque is null or p_cantidad_palets is null or p_cantidad_palets <= 0
    or p_cantidad_palets > floor(2147483647 / 126) then
    raise exception 'DATOS_EMBARQUE_INVALIDOS';
  end if;

  if p_detalle_lotes is null or jsonb_typeof(p_detalle_lotes) <> 'array'
    or jsonb_array_length(p_detalle_lotes) = 0 then
    raise exception 'DETALLE_EMBARQUE_INVALIDO';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_detalle_lotes) as d(numero_lote text, cantidad_cajas integer, cantidad_kg numeric)
    where d.numero_lote is null
      or char_length(trim(d.numero_lote)) = 0
      or char_length(trim(d.numero_lote)) > 80
      or d.cantidad_cajas is null
      or d.cantidad_cajas <= 0
      or d.cantidad_kg is null
      or d.cantidad_kg <= 0
  ) then
    raise exception 'DETALLE_EMBARQUE_INVALIDO';
  end if;

  if (
    select count(distinct trim(d.numero_lote))
    from jsonb_to_recordset(p_detalle_lotes) as d(numero_lote text, cantidad_cajas integer, cantidad_kg numeric)
  ) <> jsonb_array_length(p_detalle_lotes) then
    raise exception 'LOTES_DUPLICADOS';
  end if;

  select coalesce(sum(d.cantidad_cajas), 0)
  into v_total_cajas
  from jsonb_to_recordset(p_detalle_lotes) as d(numero_lote text, cantidad_cajas integer, cantidad_kg numeric);

  if v_total_cajas <> p_cantidad_palets::bigint * 126 then
    raise exception 'CAJAS_NO_COINCIDEN';
  end if;

  select array_agg(trim(d.numero_lote) order by trim(d.numero_lote))
  into v_lotes
  from jsonb_to_recordset(p_detalle_lotes) as d(numero_lote text, cantidad_cajas integer, cantidad_kg numeric);

  if p_registrado_por is null or char_length(trim(p_registrado_por)) = 0 then
    raise exception 'EMPLEADO_INVALIDO';
  end if;

  perform s.id
  from public.sorteos_fruta s
  join jsonb_to_recordset(p_detalle_lotes) as d(numero_lote text, cantidad_cajas integer, cantidad_kg numeric)
    on trim(s.numero_lote) = trim(d.numero_lote)
  where s.ubicacion_fruta = 'Producción'
  order by s.id
  for update of s;

  if exists (
    select 1
    from unnest(v_lotes) as lote(numero_lote)
    where not exists (
      select 1
      from public.sorteos_fruta s
      where trim(s.numero_lote) = lote.numero_lote
        and s.ubicacion_fruta = 'Producción'
    )
  ) then
    raise exception 'LOTE_NO_DISPONIBLE';
  end if;

  for v_detalle in
    select trim(d.numero_lote) as numero_lote,
      d.cantidad_cajas,
      round(d.cantidad_kg, 3) as cantidad_kg
    from jsonb_to_recordset(p_detalle_lotes) as d(numero_lote text, cantidad_cajas integer, cantidad_kg numeric)
  loop
    select coalesce(sum(s.cantidad_kg), 0)
    into v_kilos_produccion
    from public.sorteos_fruta s
    where trim(s.numero_lote) = v_detalle.numero_lote
      and s.ubicacion_fruta = 'Producción';

    select coalesce(sum(m.cantidad_kg), 0)
    into v_mermas
    from public.mermas_almacen m
    where trim(m.numero_lote) = v_detalle.numero_lote;

    select coalesce(sum(e.cantidad_kg), 0)
    into v_embarques_previos
    from public.embarque_detalles e
    where trim(e.numero_lote) = v_detalle.numero_lote;

    v_kilos_solicitados := round(v_detalle.cantidad_kg, 3);
    if v_kilos_solicitados <= 0
      or v_mermas + v_embarques_previos + v_kilos_solicitados > v_kilos_produccion then
      raise exception 'PESO_EMBARQUE_EXCEDE_SALDO';
    end if;
  end loop;

  insert into public.embarques (
    fecha_embarque,
    cantidad_palets,
    lotes,
    destino,
    registrado_por
  )
  values (
    p_fecha_embarque,
    p_cantidad_palets,
    v_lotes,
    nullif(trim(p_destino), ''),
    trim(p_registrado_por)
  )
  returning id into v_embarque_id;

  insert into public.embarque_detalles (
    embarque_id,
    numero_lote,
    cantidad_cajas,
    cantidad_kg
  )
  select
    v_embarque_id,
    trim(d.numero_lote),
    d.cantidad_cajas,
    round(d.cantidad_kg, 3)
  from jsonb_to_recordset(p_detalle_lotes) as d(numero_lote text, cantidad_cajas integer, cantidad_kg numeric);

  return v_embarque_id;
end;
$$;

revoke all on function public.registrar_embarque_con_detalle(date, integer, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.registrar_embarque_con_detalle(date, integer, jsonb, text, text) to service_role;
revoke execute on function public.registrar_embarque(date, integer, text[], text, text) from service_role;
