create or replace function public.get_material_subcategories()
returns table (subcategoria text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct trim(material.subcategoria) as subcategoria
  from public.materiales_area as material
  where material.activo = true
    and nullif(trim(material.subcategoria), '') is not null
  order by subcategoria;
$$;

revoke all on function public.get_material_subcategories()
  from public, anon, authenticated;
grant execute on function public.get_material_subcategories()
  to service_role;
