create or replace function public.registrar_merma_almacen(
  p_numero_lote text,
  p_tipo text,
  p_cantidad_kg numeric,
  p_registrado_por text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_numero_lote text;
  v_peso numeric(14, 3);
  v_kilos_produccion numeric(14, 3);
  v_mermas_anteriores numeric(14, 3);
  v_merma public.mermas_almacen;
begin
  v_numero_lote := nullif(trim(p_numero_lote), '');
  v_peso := round(p_cantidad_kg, 3);

  if v_numero_lote is null or char_length(v_numero_lote) > 80 then
    raise exception 'LOTE_INVALIDO';
  end if;

  if p_tipo is null or p_tipo not in ('Caída de mesa', 'Para deshidratado', 'Verde/sin color', 'Cáscara') then
    raise exception 'TIPO_MERMA_INVALIDO';
  end if;

  if v_peso is null or v_peso <= 0 then
    raise exception 'PESO_INVALIDO';
  end if;

  if p_registrado_por is null or char_length(trim(p_registrado_por)) = 0 then
    raise exception 'EMPLEADO_INVALIDO';
  end if;

  perform s.id
  from public.sorteos_fruta s
  where trim(s.numero_lote) = v_numero_lote
    and s.ubicacion_fruta = 'Producción'
  order by s.id
  for update;

  if not found then
    raise exception 'LOTE_NO_DISPONIBLE';
  end if;

  select coalesce(sum(s.cantidad_kg), 0)
  into v_kilos_produccion
  from public.sorteos_fruta s
  where trim(s.numero_lote) = v_numero_lote
    and s.ubicacion_fruta = 'Producción';

  select coalesce(sum(m.cantidad_kg), 0)
  into v_mermas_anteriores
  from public.mermas_almacen m
  where trim(m.numero_lote) = v_numero_lote;

  if v_mermas_anteriores + v_peso > v_kilos_produccion then
    raise exception 'PESO_MERMA_EXCEDE_PRODUCCION';
  end if;

  insert into public.mermas_almacen (
    numero_lote,
    tipo,
    cantidad_kg,
    registrado_por
  )
  values (
    v_numero_lote,
    p_tipo,
    v_peso,
    trim(p_registrado_por)
  )
  returning * into v_merma;

  return to_jsonb(v_merma);
end;
$$;

revoke all on function public.registrar_merma_almacen(text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.registrar_merma_almacen(text, text, numeric, text) to service_role;
