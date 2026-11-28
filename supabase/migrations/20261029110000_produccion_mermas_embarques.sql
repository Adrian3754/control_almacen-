create table if not exists public.mermas_produccion (
  id uuid primary key default gen_random_uuid(),
  sorteo_id uuid not null unique references public.sorteos_fruta(id) on delete cascade,
  producto_aprovechable_kg numeric(14, 3) not null default 0 check (producto_aprovechable_kg >= 0),
  merma_mesa_kg numeric(14, 3) not null default 0 check (merma_mesa_kg >= 0),
  merma_deshidratado_kg numeric(14, 3) not null default 0 check (merma_deshidratado_kg >= 0),
  merma_no_aprovechable_kg numeric(14, 3) not null default 0 check (merma_no_aprovechable_kg >= 0),
  cascara_kg numeric(14, 3) not null default 0 check (cascara_kg >= 0),
  registrado_por text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mermas_produccion_created_at_idx
  on public.mermas_produccion (created_at desc);

alter table public.mermas_produccion enable row level security;
revoke all on public.mermas_produccion from anon, authenticated;
grant all on public.mermas_produccion to service_role;

create table if not exists public.embarques (
  id uuid primary key default gen_random_uuid(),
  fecha_embarque date not null,
  cantidad_palets integer not null check (cantidad_palets > 0),
  cajas_por_palet integer not null default 126 check (cajas_por_palet = 126),
  cantidad_cajas integer generated always as (cantidad_palets * cajas_por_palet) stored,
  lotes text[] not null check (cardinality(lotes) > 0),
  destino text check (destino is null or char_length(destino) <= 120),
  registrado_por text not null,
  created_at timestamptz not null default now()
);

create index if not exists embarques_fecha_embarque_idx
  on public.embarques (fecha_embarque desc, created_at desc);

alter table public.embarques enable row level security;
revoke all on public.embarques from anon, authenticated;
grant all on public.embarques to service_role;

create or replace function public.guardar_merma_produccion(
  p_sorteo_id uuid,
  p_producto_aprovechable_kg numeric,
  p_merma_mesa_kg numeric,
  p_merma_deshidratado_kg numeric,
  p_merma_no_aprovechable_kg numeric,
  p_cascara_kg numeric,
  p_registrado_por text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peso_entrada numeric(14, 3);
begin
  select s.cantidad_kg
  into v_peso_entrada
  from public.sorteos_fruta s
  where s.id = p_sorteo_id
    and s.ubicacion_fruta = 'Producción'
  for update;

  if not found then
    raise exception 'TARIMA_NO_DISPONIBLE';
  end if;

  if p_producto_aprovechable_kg is null or p_producto_aprovechable_kg < 0
    or p_merma_mesa_kg is null or p_merma_mesa_kg < 0
    or p_merma_deshidratado_kg is null or p_merma_deshidratado_kg < 0
    or p_merma_no_aprovechable_kg is null or p_merma_no_aprovechable_kg < 0
    or p_cascara_kg is null or p_cascara_kg < 0 then
    raise exception 'PESOS_INVALIDOS';
  end if;

  if round(
    p_producto_aprovechable_kg
    + p_merma_mesa_kg
    + p_merma_deshidratado_kg
    + p_merma_no_aprovechable_kg
    + p_cascara_kg,
    3
  ) > v_peso_entrada then
    raise exception 'PESO_TOTAL_EXCEDE_ENTRADA';
  end if;

  insert into public.mermas_produccion (
    sorteo_id,
    producto_aprovechable_kg,
    merma_mesa_kg,
    merma_deshidratado_kg,
    merma_no_aprovechable_kg,
    cascara_kg,
    registrado_por
  )
  values (
    p_sorteo_id,
    p_producto_aprovechable_kg,
    p_merma_mesa_kg,
    p_merma_deshidratado_kg,
    p_merma_no_aprovechable_kg,
    p_cascara_kg,
    p_registrado_por
  )
  on conflict (sorteo_id) do update
  set producto_aprovechable_kg = excluded.producto_aprovechable_kg,
      merma_mesa_kg = excluded.merma_mesa_kg,
      merma_deshidratado_kg = excluded.merma_deshidratado_kg,
      merma_no_aprovechable_kg = excluded.merma_no_aprovechable_kg,
      cascara_kg = excluded.cascara_kg,
      registrado_por = excluded.registrado_por,
      updated_at = now();
end;
$$;

revoke all on function public.guardar_merma_produccion(uuid, numeric, numeric, numeric, numeric, numeric, text) from public, anon, authenticated;
grant execute on function public.guardar_merma_produccion(uuid, numeric, numeric, numeric, numeric, numeric, text) to service_role;

create or replace function public.registrar_embarque(
  p_fecha_embarque date,
  p_cantidad_palets integer,
  p_lotes text[],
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
begin
  if p_fecha_embarque is null or p_cantidad_palets is null or p_cantidad_palets <= 0 then
    raise exception 'DATOS_EMBARQUE_INVALIDOS';
  end if;

  if p_lotes is null or cardinality(p_lotes) = 0
    or exists (
      select 1
      from unnest(p_lotes) as lote_seleccionado(numero_lote)
      where lote_seleccionado.numero_lote is null
        or char_length(trim(lote_seleccionado.numero_lote)) = 0
    ) then
    raise exception 'LOTES_INVALIDOS';
  end if;

  if (
    select count(distinct trim(lote_seleccionado.numero_lote))
    from unnest(p_lotes) as lote_seleccionado(numero_lote)
  ) <> cardinality(p_lotes) then
    raise exception 'LOTES_DUPLICADOS';
  end if;

  if exists (
    select 1
    from unnest(p_lotes) as lote_seleccionado(numero_lote)
    where not exists (
      select 1
      from public.sorteos_fruta s
      where s.numero_lote = trim(lote_seleccionado.numero_lote)
        and s.ubicacion_fruta = 'Producción'
    )
  ) then
    raise exception 'LOTE_NO_DISPONIBLE';
  end if;

  if p_registrado_por is null or char_length(trim(p_registrado_por)) = 0 then
    raise exception 'EMPLEADO_INVALIDO';
  end if;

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
    array(
      select trim(lote_seleccionado.numero_lote)
      from unnest(p_lotes) as lote_seleccionado(numero_lote)
      order by trim(lote_seleccionado.numero_lote)
    ),
    nullif(trim(p_destino), ''),
    p_registrado_por
  )
  returning id into v_embarque_id;

  return v_embarque_id;
end;
$$;

revoke all on function public.registrar_embarque(date, integer, text[], text, text) from public, anon, authenticated;
grant execute on function public.registrar_embarque(date, integer, text[], text, text) to service_role;
