alter table public.sorteos_fruta
  add column if not exists ubicacion_fruta text not null default 'Almacén'
    check (ubicacion_fruta in ('Almacén', 'Cuarto frío', 'Producción'));

update public.sorteos_fruta
set ubicacion_fruta = case
  when salida_cuarto_frio_at is not null then 'Producción'
  when en_cuarto_frio then 'Cuarto frío'
  else 'Almacén'
end;

create index if not exists sorteos_fruta_ubicacion_fecha_idx
  on public.sorteos_fruta (ubicacion_fruta, fecha_recepcion asc, created_at asc);

create or replace function public.pasar_tarima_a_cuarto_frio(
  p_sorteo_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tarima record;
begin
  select
    s.id,
    s.numero_lote,
    s.numero_tarima,
    s.cantidad_kg
  into v_tarima
  from public.sorteos_fruta s
  where s.id = p_sorteo_id
    and s.ubicacion_fruta = 'Almacén'
  for update;

  if not found then
    raise exception 'TARIMA_NO_DISPONIBLE';
  end if;

  insert into public.movimientos (
    tarima,
    tipo,
    ubicacion,
    kilos,
    temperatura,
    estado,
    motivo,
    fecha
  )
  values (
    v_tarima.numero_tarima,
    'Entrada',
    'Cuarto frío',
    v_tarima.cantidad_kg,
    8,
    'En cuarto frío',
    format('Entrada a cuarto frío · Lote %s · Tarima %s', v_tarima.numero_lote, v_tarima.numero_tarima),
    to_char(now(), 'DD/MM/YYYY HH24:MI')
  );

  update public.sorteos_fruta
  set ubicacion_fruta = 'Cuarto frío',
      en_cuarto_frio = true,
      salida_cuarto_frio_at = null
  where id = v_tarima.id;
end;
$$;

create or replace function public.registrar_salida_tarima_cuarto_frio(
  p_sorteo_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tarima record;
begin
  select
    s.id,
    s.numero_lote,
    s.numero_tarima,
    s.cantidad_kg
  into v_tarima
  from public.sorteos_fruta s
  where s.id = p_sorteo_id
    and s.ubicacion_fruta = 'Cuarto frío'
  for update;

  if not found then
    raise exception 'TARIMA_NO_DISPONIBLE';
  end if;

  insert into public.movimientos (
    tarima,
    tipo,
    ubicacion,
    kilos,
    temperatura,
    estado,
    motivo,
    fecha
  )
  values (
    v_tarima.numero_tarima,
    'Salida',
    'Almacén',
    v_tarima.cantidad_kg,
    8,
    'En producción',
    format('Salida de cuarto frío hacia producción · Lote %s · Tarima %s', v_tarima.numero_lote, v_tarima.numero_tarima),
    to_char(now(), 'DD/MM/YYYY HH24:MI')
  );

  update public.sorteos_fruta
  set ubicacion_fruta = 'Producción',
      en_cuarto_frio = false,
      salida_cuarto_frio_at = now()
  where id = v_tarima.id;
end;
$$;

revoke all on function public.pasar_tarima_a_cuarto_frio(uuid) from public, anon, authenticated;
grant execute on function public.pasar_tarima_a_cuarto_frio(uuid) to service_role;
revoke all on function public.registrar_salida_tarima_cuarto_frio(uuid) from public, anon, authenticated;
grant execute on function public.registrar_salida_tarima_cuarto_frio(uuid) to service_role;
