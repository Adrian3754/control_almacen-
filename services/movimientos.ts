import { supabase } from "../lib/supabase";

type TipoMovimiento = "Entrada" | "Salida";
type Ubicacion = "Almacén" | "Cuarto frío";

export type Movimiento = {
  id: string;
  tarima: string;
  tipo: TipoMovimiento;
  ubicacion: Ubicacion;
  kilos: number;
  temperatura: number;
  estado: string;
  motivo: string;
  fecha: string;
};

export type NewMovimiento = Omit<Movimiento, "id">;

export async function fetchMovimientos(): Promise<Movimiento[]> {
  const { data, error } = await supabase.from("movimientos").select("*");
  if (error) {
    console.error("Supabase fetchMovimientos failed:", error.message);
    throw new Error(`No se pudieron cargar los movimientos: ${error.message}`);
  }
  return (data ?? []) as Movimiento[];
}

export async function createMovimiento(item: NewMovimiento): Promise<Movimiento> {
  try {
    const { data, error } = await supabase.from("movimientos").insert(item).select().single();
    if (error) {
      console.warn("Supabase createMovimiento failed:", error.message);
      return { id: `MOV-${Date.now()}`, ...item };
    }
    return data as Movimiento;
  } catch (error) {
    console.warn("Supabase createMovimiento error:", error);
    return { id: `MOV-${Date.now()}`, ...item };
  }
}
