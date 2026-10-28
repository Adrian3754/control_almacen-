import { supabase } from "../lib/supabase";

export type Tarima = {
  id: string;
  createdAt: string;
  weight: number;
  status: "Abierta" | "Cerrada";
  description: string;
  product: string;
  quantity: number;
  barcode: string;
};

export type NewTarima = Omit<Tarima, "id">;

export async function fetchTarimas(): Promise<Tarima[]> {
  const { data, error } = await supabase.from("tarimas").select("*");
  if (error) {
    console.error("Supabase fetchTarimas failed:", error.message);
    throw new Error(`No se pudieron cargar las tarimas: ${error.message}`);
  }
  return (data ?? []) as Tarima[];
}

export async function createTarima(item: NewTarima): Promise<Tarima> {
  try {
    const { data, error } = await supabase.from("tarimas").insert(item).select().single();
    if (error) {
      console.warn("Supabase createTarima failed:", error.message);
      return { id: `TAR-${Date.now()}`, ...item };
    }
    return data as Tarima;
  } catch (error) {
    console.warn("Supabase createTarima error:", error);
    return { id: `TAR-${Date.now()}`, ...item };
  }
}
