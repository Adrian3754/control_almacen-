  create table if not exists public.perfiles_acceso_modulos (
    perfil_id uuid primary key references public.perfiles(id) on delete cascade,
    modulos text[] not null default '{}',
    updated_at timestamptz not null default now()
  );

  alter table public.perfiles_acceso_modulos enable row level security;
  revoke all on public.perfiles_acceso_modulos from anon, authenticated;
  grant all on public.perfiles_acceso_modulos to service_role;
