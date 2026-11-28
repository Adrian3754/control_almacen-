"use server";

import { revalidatePath } from "next/cache";
import { getServerEmployeeSession } from "@/lib/serverEmployeeSession";
import { createServerSupabaseClient } from "@/lib/supabase";

const categoriasMermaAlmacen = [
  "Caída de mesa",
  "Para deshidratado",
  "Verde/sin color",
  "Cáscara",
] as const;

export type CategoriaMermaAlmacen = (typeof categoriasMermaAlmacen)[number];

export type TarimaProduccion = {
  id: string;
  numero_lote: string;
  numero_tarima: string;
  fecha_recepcion: string;
  salida_cuarto_frio_at: string;
  cantidad_kg: number;
};

export type MermaAlmacen = {
  id: string;
  numero_lote: string;
  tipo: CategoriaMermaAlmacen;
  cantidad_kg: number;
  registrado_por: string;
  created_at: string;
};

export type Embarque = {
  id: string;
  fecha_embarque: string;
  cantidad_palets: number;
  cajas_por_palet: number;
  cantidad_cajas: number;
  lotes: string[];
  detalle: DetalleEmbarque[];
  destino: string;
  created_at: string;
};

export type LoteEmbarque = {
  numero_lote: string;
  kilos_disponibles: number;
};

export type DetalleEmbarque = {
  numero_lote: string;
  cantidad_cajas: number;
  cantidad_kg: number;
};

type TarimaRow = {
  id: string;
  numero_lote: string;
  numero_tarima: string;
  fecha_recepcion: string;
  salida_cuarto_frio_at: string | null;
  cantidad_kg: number | string;
};

type MermaAlmacenRow = {
  id: string;
  numero_lote: string;
  tipo: CategoriaMermaAlmacen;
  cantidad_kg: number | string;
  registrado_por: string;
  created_at: string;
};

type EmbarqueRow = {
  id: string;
  fecha_embarque: string;
  cantidad_palets: number;
  cajas_por_palet: number;
  cantidad_cajas: number;
  lotes: string[] | null;
  destino: string | null;
  created_at: string;
};

type DetalleEmbarqueRow = {
  embarque_id: string;
  numero_lote: string;
  cantidad_cajas: number;
  cantidad_kg: number | string;
};

async function getAllDetallesEmbarque(
  supabase: Awaited<ReturnType<typeof getAuthenticatedSupabase>>["supabase"],
  embarqueIds?: string[]
): Promise<DetalleEmbarqueRow[]> {
  const rows: DetalleEmbarqueRow[] = [];
  const pageSize = 500;
  let offset = 0;

  while (true) {
    const result = embarqueIds
      ? await supabase
          .from("embarque_detalles")
          .select("embarque_id, numero_lote, cantidad_cajas, cantidad_kg")
          .in("embarque_id", embarqueIds)
          .range(offset, offset + pageSize - 1)
      : await supabase
          .from("embarque_detalles")
          .select("embarque_id, numero_lote, cantidad_cajas, cantidad_kg")
          .range(offset, offset + pageSize - 1);

    if (result.error) {
      console.error("Error al consultar el detalle de embarques:", result.error.message);
      throw new Error("No se pudo consultar el detalle por lote de los embarques.");
    }

    const page = (result.data ?? []) as DetalleEmbarqueRow[];
    rows.push(...page);
    if (page.length < pageSize) break;
    offset += pageSize;
  }

  return rows;
}

async function getAuthenticatedSupabase() {
  const session = await getServerEmployeeSession();
  if (!session) throw new Error("Inicia sesión para consultar o registrar producción.");

  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("perfiles")
    .select("numero_empleado, nombre")
    .eq("numero_empleado", session.numero_empleado)
    .maybeSingle();

  if (error) {
    console.error("Error al validar el empleado para producción:", error.message);
    throw new Error("No se pudo validar tu sesión. Intenta de nuevo.");
  }
  if (!data) throw new Error("Tu sesión ya no está activa. Vuelve a iniciar sesión.");

  return {
    supabase,
    numeroEmpleado: session.numero_empleado,
    nombreEmpleado: String(data.nombre ?? session.numero_empleado),
  };
}

export async function getProduccionTarimasAction(): Promise<TarimaProduccion[]> {
  const { supabase } = await getAuthenticatedSupabase();
  const tarimasResult = await supabase
    .from("sorteos_fruta")
    .select("id, numero_lote, numero_tarima, fecha_recepcion, salida_cuarto_frio_at, cantidad_kg")
    .eq("ubicacion_fruta", "Producción")
    .order("salida_cuarto_frio_at", { ascending: false })
    .limit(1000);

  if (tarimasResult.error) {
    console.error("Error al cargar las tarimas enviadas a producción:", tarimasResult.error.message);
    throw new Error("No se pudieron cargar las tarimas enviadas a producción.");
  }

  return ((tarimasResult.data ?? []) as TarimaRow[]).map((row) => ({
    id: String(row.id),
    numero_lote: String(row.numero_lote),
    numero_tarima: String(row.numero_tarima),
    fecha_recepcion: String(row.fecha_recepcion),
    salida_cuarto_frio_at: String(row.salida_cuarto_frio_at ?? ""),
    cantidad_kg: Number(row.cantidad_kg),
  }));
}

function mapMermaAlmacen(row: MermaAlmacenRow): MermaAlmacen {
  return {
    id: String(row.id),
    numero_lote: String(row.numero_lote),
    tipo: row.tipo,
    cantidad_kg: Number(row.cantidad_kg),
    registrado_por: String(row.registrado_por),
    created_at: String(row.created_at),
  };
}

export async function getMermasAlmacenAction(): Promise<MermaAlmacen[]> {
  const { supabase } = await getAuthenticatedSupabase();
  const registros: MermaAlmacen[] = [];
  const pageSize = 500;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("mermas_almacen")
      .select("id, numero_lote, tipo, cantidad_kg, registrado_por, created_at")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) {
      console.error("Error al cargar las mermas recibidas en almacén:", error.message);
      throw new Error("No se pudo cargar el historial de mermas. Verifica que la migración esté aplicada.");
    }

    registros.push(...((data ?? []) as MermaAlmacenRow[]).map(mapMermaAlmacen));
    if (!data || data.length < pageSize) break;
    offset += pageSize;
  }

  return registros;
}

export async function registrarMermaAlmacenAction(input: {
  numeroLote: string;
  tipo: CategoriaMermaAlmacen;
  cantidadKg: number;
}): Promise<MermaAlmacen> {
  const numeroLote = typeof input?.numeroLote === "string" ? input.numeroLote.trim() : "";
  const tipo = input?.tipo;
  const cantidadKg = Number(input?.cantidadKg);

  if (!numeroLote || numeroLote.length > 80) {
    throw new Error("El lote del papel debe tener entre 1 y 80 caracteres.");
  }
  if (!categoriasMermaAlmacen.includes(tipo)) {
    throw new Error("Selecciona una categoría de merma válida.");
  }
  if (!Number.isFinite(cantidadKg) || cantidadKg <= 0 || cantidadKg > 99999999999.999) {
    throw new Error("El peso debe ser un número mayor que cero.");
  }

  const pesoRedondeado = Math.round((cantidadKg + Number.EPSILON) * 1000) / 1000;
  if (pesoRedondeado <= 0) throw new Error("El peso debe ser al menos 0.001 kg.");

  const { supabase, nombreEmpleado } = await getAuthenticatedSupabase();
  const { data: registro, error } = await supabase.rpc("registrar_merma_almacen", {
    p_numero_lote: numeroLote,
    p_tipo: tipo,
    p_cantidad_kg: pesoRedondeado,
    p_registrado_por: nombreEmpleado,
  });

  if (error || !registro || typeof registro !== "object") {
    console.error("Error al registrar merma recibida en almacén:", error?.message ?? "No se recibió el registro creado.");
    if (error?.message.includes("LOTE_NO_DISPONIBLE")) {
      throw new Error("Ese lote no tiene kilos registrados en Producción. Revisa el número del papelito.");
    }
    if (error?.message.includes("PESO_MERMA_EXCEDE_PRODUCCION")) {
      throw new Error("Ese peso supera los kilos que quedan en Producción para el lote.");
    }
    throw new Error("No se pudo guardar el pesaje. Verifica que la migración de descuento de mermas esté aplicada.");
  }

  revalidatePath("/mermas");
  revalidatePath("/produccion");
  return mapMermaAlmacen(registro as MermaAlmacenRow);
}

export async function getLotesParaEmbarqueAction(): Promise<LoteEmbarque[]> {
  const { supabase } = await getAuthenticatedSupabase();
  const [tarimas, mermas, detalles] = await Promise.all([
    getProduccionTarimasAction(),
    getMermasAlmacenAction(),
    getAllDetallesEmbarque(supabase),
  ]);

  const resumen = new Map<string, number>();
  for (const tarima of tarimas) {
    resumen.set(tarima.numero_lote, (resumen.get(tarima.numero_lote) ?? 0) + tarima.cantidad_kg);
  }

  for (const merma of mermas) {
    resumen.set(merma.numero_lote, (resumen.get(merma.numero_lote) ?? 0) - merma.cantidad_kg);
  }

  for (const row of detalles) {
    const lote = String(row.numero_lote);
    resumen.set(lote, (resumen.get(lote) ?? 0) - Number(row.cantidad_kg));
  }

  return [...resumen.entries()]
    .map(([numero_lote, kilos_disponibles]) => ({
      numero_lote,
      kilos_disponibles: Math.max(0, kilos_disponibles),
    }))
    .filter((lote) => lote.kilos_disponibles > 0)
    .sort((a, b) => a.numero_lote.localeCompare(b.numero_lote, "es-MX", { numeric: true }));
}

export async function getEmbarquesAction(): Promise<Embarque[]> {
  const { supabase } = await getAuthenticatedSupabase();
  const embarquesResult = await
    supabase
    .from("embarques")
    .select("id, fecha_embarque, cantidad_palets, cajas_por_palet, cantidad_cajas, lotes, destino, created_at")
    .order("fecha_embarque", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(500);

  if (embarquesResult.error) {
    console.error("Error al cargar el historial de embarques:", embarquesResult.error.message);
    throw new Error("No se pudo cargar el historial de embarques.");
  }
  const embarqueRows = (embarquesResult.data ?? []) as EmbarqueRow[];
  const detalles = await getAllDetallesEmbarque(supabase, embarqueRows.map((row) => String(row.id)));

  const detallesPorEmbarque = new Map<string, DetalleEmbarque[]>();
  for (const row of detalles) {
    const detalles = detallesPorEmbarque.get(row.embarque_id) ?? [];
    detalles.push({
      numero_lote: String(row.numero_lote),
      cantidad_cajas: Number(row.cantidad_cajas),
      cantidad_kg: Number(row.cantidad_kg),
    });
    detallesPorEmbarque.set(row.embarque_id, detalles);
  }

  return embarqueRows.map((row) => ({
    id: String(row.id),
    fecha_embarque: String(row.fecha_embarque),
    cantidad_palets: Number(row.cantidad_palets),
    cajas_por_palet: Number(row.cajas_por_palet),
    cantidad_cajas: Number(row.cantidad_cajas),
    lotes: row.lotes ?? [],
    detalle: detallesPorEmbarque.get(String(row.id)) ?? [],
    destino: row.destino ?? "",
    created_at: String(row.created_at),
  }));
}

export async function getKilosEmbarcadosPorLoteAction(): Promise<Record<string, number>> {
  const { supabase } = await getAuthenticatedSupabase();
  const detalles = await getAllDetallesEmbarque(supabase);
  const kilosPorLote: Record<string, number> = {};

  for (const detalle of detalles) {
    kilosPorLote[detalle.numero_lote] =
      (kilosPorLote[detalle.numero_lote] ?? 0) + Number(detalle.cantidad_kg);
  }

  return kilosPorLote;
}

export async function registrarEmbarqueAction(input: {
  fecha: string;
  cantidadPalets: number;
  detalle: DetalleEmbarque[];
  destino: string;
}): Promise<void> {
  const fecha = typeof input?.fecha === "string" ? input.fecha.trim() : "";
  const cantidadPalets = Number(input?.cantidadPalets);
  const detalle = Array.isArray(input?.detalle)
    ? input.detalle.map((item) => ({
        numero_lote: typeof item?.numero_lote === "string" ? item.numero_lote.trim() : "",
        cantidad_cajas: Number(item?.cantidad_cajas),
        cantidad_kg: Number(item?.cantidad_kg),
      }))
    : [];
  const destino = typeof input?.destino === "string" ? input.destino.trim() : "";

  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? new Date(`${fecha}T00:00:00.000Z`) : null;
  if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== fecha) {
    throw new Error("Selecciona una fecha de embarque válida.");
  }
  if (!Number.isSafeInteger(cantidadPalets) || cantidadPalets < 1 || cantidadPalets > Math.floor(2147483647 / 126)) {
    throw new Error("La cantidad de palets debe ser un número entero mayor que cero.");
  }
  if (detalle.length === 0 || detalle.some((item) =>
    !item.numero_lote ||
    item.numero_lote.length > 80 ||
    !Number.isSafeInteger(item.cantidad_cajas) ||
    item.cantidad_cajas < 1 ||
    !Number.isFinite(item.cantidad_kg) ||
    item.cantidad_kg <= 0 ||
    item.cantidad_kg > 99999999999.999
  )) {
    throw new Error("Cada lote debe tener cajas y kilos enviados válidos.");
  }
  if (new Set(detalle.map((item) => item.numero_lote)).size !== detalle.length) {
    throw new Error("No repitas un lote en el mismo embarque.");
  }
  if (detalle.reduce((total, item) => total + item.cantidad_cajas, 0) !== cantidadPalets * 126) {
    throw new Error(`Las cajas asignadas a los lotes deben sumar exactamente ${cantidadPalets * 126}.`);
  }
  if (destino.length > 120) {
    throw new Error("El cliente o destino debe tener máximo 120 caracteres.");
  }

  const { supabase, numeroEmpleado } = await getAuthenticatedSupabase();
  const detalleRedondeado = detalle.map((item) => ({
    ...item,
    cantidad_kg: Math.round((item.cantidad_kg + Number.EPSILON) * 1000) / 1000,
  }));
  const { error } = await supabase.rpc("registrar_embarque_con_detalle", {
    p_fecha_embarque: fecha,
    p_cantidad_palets: cantidadPalets,
    p_detalle_lotes: detalleRedondeado,
    p_destino: destino || null,
    p_registrado_por: numeroEmpleado,
  });

  if (error) {
    console.error("Error al registrar embarque:", error.message);
    if (error.message.includes("LOTE_NO_DISPONIBLE")) {
      throw new Error("Uno o más lotes ya no están disponibles en producción. Actualiza la lista.");
    }
    if (error.message.includes("CAJAS_NO_COINCIDEN")) {
      throw new Error("Las cajas asignadas a los lotes deben sumar exactamente las cajas de todos los palets.");
    }
    if (error.message.includes("PESO_EMBARQUE_EXCEDE_SALDO")) {
      throw new Error("Los kilos enviados de uno de los lotes superan su saldo disponible en Producción.");
    }
    throw new Error("No se pudo registrar el embarque.");
  }

  revalidatePath("/embarques");
  revalidatePath("/produccion");
}
