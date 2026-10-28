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
    and s.en_cuarto_frio = true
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
  set en_cuarto_frio = false,
      salida_cuarto_frio_at = now()
  where id = v_tarima.id;
end;
$$;

revoke all on function public.registrar_salida_tarima_cuarto_frio(uuid) from public, anon, authenticated;
grant execute on function public.registrar_salida_tarima_cuarto_frio(uuid) to service_role;
