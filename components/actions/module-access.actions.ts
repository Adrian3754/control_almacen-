"use server";

import { createServerSupabaseClient } from "@/lib/supabase";
import { getServerEmployeeSession } from "@/lib/serverEmployeeSession";
import {
  assignableModuleKeys,
  getDefaultModuleAccess,
  type ApplicationModuleKey,
} from "@/lib/moduleAccess";
import { revalidatePath } from "next/cache";

async function getCurrentProfile() {
  const session = await getServerEmployeeSession();
  if (!session) {
    throw new Error("Inicia sesión para consultar los módulos autorizados.");
  }

  const supabase = createServerSupabaseClient();
  const { data: profile, error } = await supabase
    .from("perfiles")
    .select("id, nivel_jerarquia")
    .eq("numero_empleado", session.numero_empleado)
    .maybeSingle();

  if (error) {
    console.error("Error validando el perfil para permisos de módulos:", error.message);
    throw new Error("No se pudieron validar tus permisos de módulos.");
  }
  if (!profile) {
    throw new Error("No se encontró tu perfil activo.");
  }

  return { supabase, profile, level: Number(profile.nivel_jerarquia) };
}

async function requireModuleAdministrator() {
  const current = await getCurrentProfile();
  if (current.level !== 1) {
    throw new Error("Solo jerarquía 1 puede modificar permisos de módulos.");
  }
  return current.supabase;
}

export async function getCurrentModuleAccessAction(): Promise<ApplicationModuleKey[]> {
  const { supabase, profile, level } = await getCurrentProfile();
  if (level === 1) {
    return getDefaultModuleAccess(level);
  }

  const { data, error } = await supabase
    .from("perfiles_acceso_modulos")
    .select("modulos")
    .eq("perfil_id", profile.id)
    .maybeSingle();

  if (error) {
    console.error("Error cargando permisos de módulos:", error.message);
    throw new Error("No se pudieron cargar tus permisos de módulos.");
  }

  if (!data) {
    return getDefaultModuleAccess(level);
  }

  return (data.modulos as string[])
    .filter((module): module is ApplicationModuleKey => assignableModuleKeys.has(module as ApplicationModuleKey));
}

export async function getProfileModuleAccessAction(profileId: string): Promise<{
  modules: ApplicationModuleKey[];
  customized: boolean;
}> {
  const supabase = await requireModuleAdministrator();
  if (typeof profileId !== "string" || !profileId.trim()) {
    throw new Error("Selecciona un perfil válido.");
  }

  const { data: profile, error: profileError } = await supabase
    .from("perfiles")
    .select("nivel_jerarquia")
    .eq("id", profileId)
    .maybeSingle();

  if (profileError) {
    console.error("Error consultando perfil para asignar módulos:", profileError.message);
    throw new Error("No se pudo consultar el perfil seleccionado.");
  }
  if (!profile) {
    throw new Error("No se encontró el perfil seleccionado.");
  }

  const level = Number(profile.nivel_jerarquia);
  if (level === 1) {
    return { modules: getDefaultModuleAccess(level), customized: false };
  }

  const { data, error } = await supabase
    .from("perfiles_acceso_modulos")
    .select("modulos")
    .eq("perfil_id", profileId)
    .maybeSingle();

  if (error) {
    console.error("Error cargando módulos del perfil:", error.message);
    throw new Error("No se pudieron cargar los módulos del perfil.");
  }

  return {
    modules: data
      ? (data.modulos as string[]).filter((module): module is ApplicationModuleKey =>
          assignableModuleKeys.has(module as ApplicationModuleKey)
        )
      : getDefaultModuleAccess(level),
    customized: Boolean(data),
  };
}

export async function saveProfileModuleAccessAction(
  profileId: string,
  modules: string[]
): Promise<void> {
  const supabase = await requireModuleAdministrator();
  if (
    typeof profileId !== "string" ||
    !profileId.trim() ||
    !Array.isArray(modules) ||
    modules.some((module) => typeof module !== "string" || !assignableModuleKeys.has(module as ApplicationModuleKey))
  ) {
    throw new Error("La lista de módulos no es válida.");
  }

  const uniqueModules = [...new Set(modules)];
  const { data: profile, error: profileError } = await supabase
    .from("perfiles")
    .select("nivel_jerarquia")
    .eq("id", profileId)
    .maybeSingle();

  if (profileError) {
    console.error("Error validando el perfil para guardar módulos:", profileError.message);
    throw new Error("No se pudo validar el perfil seleccionado.");
  }
  if (!profile) {
    throw new Error("No se encontró el perfil seleccionado.");
  }
  if (Number(profile.nivel_jerarquia) === 1) {
    throw new Error("Los permisos de módulos de jerarquía 1 no se pueden modificar.");
  }

  const { error } = await supabase
    .from("perfiles_acceso_modulos")
    .upsert(
      { perfil_id: profileId, modulos: uniqueModules, updated_at: new Date().toISOString() },
      { onConflict: "perfil_id" }
    );

  if (error) {
    console.error("Error guardando permisos de módulos:", error.message);
    throw new Error("No se pudieron guardar los permisos de módulos.");
  }

  revalidatePath("/settings/usuarios");
}
