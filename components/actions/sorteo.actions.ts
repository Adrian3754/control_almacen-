"use server";

import { revalidatePath } from "next/cache";
import { getServerEmployeeSession } from "@/lib/serverEmployeeSession";
import { createServerSupabaseClient } from "@/lib/supabase";

export type CorteParaSorteo = {
  id: string;
  numero_registro: number;
  numero_lotes: number;
  fecha: string;
};

export type Sorteo = {
  id: string;
  registro_corte_id: string;
  numero_lote: string;
  fecha_recepcion: string;
  numero_tarima: string;
  cantidad_kg: number;
  created_at: string;
};

export type TarimaCuartoFrio = Sorteo;

export type InventarioCuartoFrio = {
  enAlmacen: TarimaCuartoFrio[];
  enCuartoFrio: TarimaCuartoFrio[];
};

export type InventarioFrutaKilos = {
  almacen: number;
  cuartoFrio: number;
  produccion: number;
};

type SorteoInput = {
  registroCorteId: string;
  numeroTarima: string;
  cantidadKg: number;
};

async function getAuthenticatedSupabase() {
  const session = await getServerEmployeeSession();
  if (!session) throw new Error("Inicia sesión para consultar o registrar sorteos.");

  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("perfiles")
    .select("numero_empleado")
    .eq("numero_empleado", session.numero_empleado)
    .maybeSingle();

  if (error) {
    console.error("Error al validar el empleado para sorteos:", error.message);
    throw new Error("No se pudo validar tu sesión. Intenta de nuevo.");
  }
  if (!data) throw new Error("Tu sesión ya no está activa. Vuelve a iniciar sesión.");

  return { supabase, numeroEmpleado: session.numero_empleado };
}

function mapSorteo(row: Record<string, unknown>): Sorteo {
  return {
    id: String(row.id),
    registro_corte_id: String(row.registro_corte_id ?? ""),
    numero_lote: String(row.numero_lote),
    fecha_recepcion: String(row.fecha_recepcion),
    numero_tarima: String(row.numero_tarima),
    cantidad_kg: Number(row.cantidad_kg),
    created_at: String(row.created_at),
  };
}

export async function getCortesParaSorteoAction(): Promise<CorteParaSorteo[]> {
  const { supabase } = await getAuthenticatedSupabase();
  const { data, error } = await supabase
    .from("registro_cortes")
    .select("id, numero_registro, numero_lotes, fecha")
    .order("numero_registro", { ascending: false })
    .limit(500);

  if (error) {
    console.error("Error al cargar lotes de Cortes para sorteo:", error.message);
    throw new Error("No se pudieron cargar los lotes de Cortes.");
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    numero_registro: Number(row.numero_registro),
    numero_lotes: Number(row.numero_lotes ?? 0),
    fecha: String(row.fecha),
  })).filter((corte) => Number.isInteger(corte.numero_lotes) && corte.numero_lotes > 0);
}

export async function getSorteosAction(): Promise<Sorteo[]> {
  const { supabase } = await getAuthenticatedSupabase();
  const { data, error } = await supabase
    .from("sorteos_fruta")
    .select("id, registro_corte_id, numero_lote, fecha_recepcion, numero_tarima, cantidad_kg, created_at")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("Error al consultar sorteos guardados:", error.message);
    throw new Error("No se pudieron cargar los sorteos. Verifica que la migración del módulo esté aplicada.");
  }

  return (data ?? []).map((row) => mapSorteo(row));
}

export async function getInventarioCuartoFrioAction(): Promise<InventarioCuartoFrio> {
  const { supabase } = await getAuthenticatedSupabase();
  const { data, error } = await supabase
    .from("sorteos_fruta")
    .select("id, registro_corte_id, numero_lote, fecha_recepcion, numero_tarima, cantidad_kg, ubicacion_fruta, created_at")
    .in("ubicacion_fruta", ["Almacén", "Cuarto frío"])
    .order("fecha_recepcion", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(1000);

  if (error) {
    console.error("Error al cargar inventario del cuarto frío:", error.message);
    throw new Error("No se pudo cargar el inventario del cuarto frío.");
  }

  const registros = (data ?? []).map((row) => ({
    ubicacion: String(row.ubicacion_fruta),
    tarima: mapSorteo(row),
  }));

  return {
    enAlmacen: registros.filter((item) => item.ubicacion === "Almacén").map((item) => item.tarima),
    enCuartoFrio: registros.filter((item) => item.ubicacion === "Cuarto frío").map((item) => item.tarima),
  };
}

export async function getInventarioFrutaKilosAction(): Promise<InventarioFrutaKilos> {
  const { supabase } = await getAuthenticatedSupabase();
  const kilos: InventarioFrutaKilos = { almacen: 0, cuartoFrio: 0, produccion: 0 };
  const pageSize = 500;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("sorteos_fruta")
      .select("id, ubicacion_fruta, cantidad_kg")
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) {
      console.error("Error al consultar kilos por ubicación de fruta:", error.message);
      throw new Error("No se pudieron cargar los kilos de fruta por ubicación.");
    }

    for (const row of data ?? []) {
      const quantity = Number(row.cantidad_kg);
      if (!Number.isFinite(quantity) || quantity <= 0) continue;

      if (row.ubicacion_fruta === "Almacén") kilos.almacen += quantity;
      else if (row.ubicacion_fruta === "Cuarto frío") kilos.cuartoFrio += quantity;
      else if (row.ubicacion_fruta === "Producción") kilos.produccion += quantity;
    }

    if (!data || data.length < pageSize) break;
    offset += pageSize;
  }

  return kilos;
}

export async function crearSorteoAction(input: SorteoInput): Promise<Sorteo> {
  if (!input || typeof input !== "object") throw new Error("Completa los datos del sorteo.");

  const corteId = typeof input.registroCorteId === "string" ? input.registroCorteId.trim() : "";
  const numeroTarima = typeof input.numeroTarima === "string" ? input.numeroTarima.trim() : "";
  const cantidadKg = Number(input.cantidadKg);

  if (!corteId) throw new Error("Selecciona un lote registrado en Cortes.");
  if (!numeroTarima || numeroTarima.length > 60) throw new Error("El número de tarima es obligatorio y debe tener máximo 60 caracteres.");
  if (!Number.isFinite(cantidadKg) || cantidadKg <= 0) throw new Error("La cantidad pesada debe ser mayor que cero.");

  const { supabase, numeroEmpleado } = await getAuthenticatedSupabase();
  const { data: corte, error: corteError } = await supabase
    .from("registro_cortes")
    .select("numero_lotes, fecha")
    .eq("id", corteId)
    .single();

  if (corteError || !corte) {
    if (corteError) console.error("Error al validar el lote seleccionado para sorteo:", corteError.message);
    throw new Error("El lote seleccionado ya no está disponible en Cortes. Actualiza la página e inténtalo de nuevo.");
  }

  const numeroLotes = Number(corte.numero_lotes);
  if (!Number.isInteger(numeroLotes) || numeroLotes <= 0) {
    throw new Error("El registro seleccionado no tiene un número de lotes válido en Cortes.");
  }

  const numeroLote = `YA${String(numeroLotes).padStart(4, "0")}`;
  const { data, error } = await supabase
    .from("sorteos_fruta")
    .insert({
      registro_corte_id: corteId,
      numero_lote: numeroLote,
      fecha_recepcion: String(corte.fecha),
      numero_tarima: numeroTarima,
      cantidad_kg: Math.round((cantidadKg + Number.EPSILON) * 1000) / 1000,
      en_cuarto_frio: false,
      ubicacion_fruta: "Almacén",
      registrado_por: String(numeroEmpleado),
    })
    .select("id, registro_corte_id, numero_lote, fecha_recepcion, numero_tarima, cantidad_kg, created_at")
    .single();

  if (error) {
    console.error("Error al guardar el sorteo:", error.message);
    throw new Error("No se pudo guardar el sorteo. Intenta de nuevo.");
  }

  revalidatePath("/sorteo");
  revalidatePath("/cuarto-frio");
  revalidatePath("/dashboard");
  return mapSorteo(data);
}

export async function pasarTarimaACuartoFrioAction(sorteoIdInput: string): Promise<void> {
  const sorteoId = typeof sorteoIdInput === "string" ? sorteoIdInput.trim() : "";
  if (!sorteoId) throw new Error("Selecciona la tarima que pasará al cuarto frío.");

  const { supabase } = await getAuthenticatedSupabase();
  const { error } = await supabase.rpc("pasar_tarima_a_cuarto_frio", {
    p_sorteo_id: sorteoId,
  });

  if (error) {
    console.error("Error al pasar tarima del almacén al cuarto frío:", error.message);
    if (error.message.includes("TARIMA_NO_DISPONIBLE")) {
      throw new Error("La tarima ya no está en almacén. Actualiza la página.");
    }
    throw new Error("No se pudo pasar la tarima al cuarto frío.");
  }

  revalidatePath("/movimientos");
  revalidatePath("/sorteo");
  revalidatePath("/cuarto-frio");
  revalidatePath("/dashboard");
}

export async function marcarSalidaCuartoFrioAction(sorteoIdInput: string): Promise<void> {
  const sorteoId = typeof sorteoIdInput === "string" ? sorteoIdInput.trim() : "";
  if (!sorteoId) throw new Error("Selecciona la tarima que salió a producción.");

  const { supabase } = await getAuthenticatedSupabase();
  const { error } = await supabase.rpc("registrar_salida_tarima_cuarto_frio", {
    p_sorteo_id: sorteoId,
  });

  if (error) {
    console.error("Error al registrar la salida de la tarima del cuarto frío:", error.message);
    if (error.message.includes("TARIMA_NO_DISPONIBLE")) {
      throw new Error("La tarima ya salió del cuarto frío. Actualiza la página.");
    }
    throw new Error("No se pudo actualizar el cuarto frío.");
  }

  revalidatePath("/movimientos");
  revalidatePath("/sorteo");
  revalidatePath("/cuarto-frio");
  revalidatePath("/produccion");
  revalidatePath("/mermas");
  revalidatePath("/embarques");
  revalidatePath("/dashboard");
}
