"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  getInventarioCuartoFrioAction,
  marcarSalidaCuartoFrioAction,
  pasarTarimaACuartoFrioAction,
  type InventarioCuartoFrio,
  type TarimaCuartoFrio,
} from "@/components/actions/sorteo.actions";

function fechaVisible(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function pesoVisible(value: number) {
  return `${value.toLocaleString("es-MX", { maximumFractionDigits: 3 })} kg`;
}

export default function CuartoFrioPage() {
  const [inventario, setInventario] = useState<InventarioCuartoFrio>({
    enAlmacen: [],
    enCuartoFrio: [],
  });
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function cargarInventario() {
    setError("");
    try {
      setInventario(await getInventarioCuartoFrioAction());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el inventario.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    getInventarioCuartoFrioAction()
      .then((result) => {
        if (mounted) setInventario(result);
      })
      .catch((loadError: unknown) => {
        if (mounted) {
          setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el inventario.");
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const tarimasPorLote = useMemo(() => {
    const lotes = new Map<string, number>();
    for (const tarima of inventario.enCuartoFrio) {
      lotes.set(tarima.numero_lote, (lotes.get(tarima.numero_lote) ?? 0) + 1);
    }
    return lotes;
  }, [inventario.enCuartoFrio]);

  async function moverTarima(tarima: TarimaCuartoFrio, destino: "Cuarto frío" | "Producción") {
    const textoAccion = destino === "Cuarto frío" ? "pasar al cuarto frío" : "enviar a producción";
    if (!window.confirm(`¿Confirmas ${textoAccion} la tarima ${tarima.numero_tarima} del lote ${tarima.numero_lote}?`)) {
      return;
    }

    setSavingId(tarima.id);
    setError("");
    setSuccess("");
    try {
      if (destino === "Cuarto frío") {
        await pasarTarimaACuartoFrioAction(tarima.id);
      } else {
        await marcarSalidaCuartoFrioAction(tarima.id);
      }
      setSuccess(`Tarima ${tarima.numero_tarima} · ${tarima.numero_lote}: movimiento a ${destino.toLocaleLowerCase("es-MX")} registrado.`);
      await cargarInventario();
    } catch (moveError) {
      setError(moveError instanceof Error ? moveError.message : "No se pudo registrar el movimiento.");
    } finally {
      setSavingId(null);
    }
  }

  function renderTarimas(tarimas: TarimaCuartoFrio[], accion: "Cuarto frío" | "Producción") {
    if (tarimas.length === 0) {
      return (
        <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          No hay tarimas en esta sección.
        </p>
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 font-medium text-slate-600">Lote</th>
              <th className="px-4 py-3 font-medium text-slate-600">Tarima</th>
              <th className="px-4 py-3 font-medium text-slate-600">Fecha de recepción</th>
              <th className="px-4 py-3 font-medium text-slate-600">Peso</th>
              <th className="px-4 py-3 font-medium text-slate-600">Movimiento</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {tarimas.map((tarima) => (
              <tr key={tarima.id} className="hover:bg-slate-50">
                <td className="px-4 py-4 font-semibold text-slate-900">{tarima.numero_lote}</td>
                <td className="px-4 py-4 text-slate-700">{tarima.numero_tarima}</td>
                <td className="px-4 py-4 text-slate-600">{fechaVisible(tarima.fecha_recepcion)}</td>
                <td className="px-4 py-4 text-slate-600">{pesoVisible(tarima.cantidad_kg)}</td>
                <td className="px-4 py-4">
                  <button
                    type="button"
                    onClick={() => void moverTarima(tarima, accion)}
                    disabled={savingId === tarima.id}
                    className={`min-h-10 rounded-lg px-3 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                      accion === "Cuarto frío"
                        ? "bg-sky-800 hover:bg-sky-900"
                        : "bg-emerald-800 hover:bg-emerald-900"
                    }`}
                  >
                    {savingId === tarima.id
                      ? "Registrando..."
                      : accion === "Cuarto frío"
                        ? "Pasar a cuarto frío"
                        : "Salida a producción"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-transparent">
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
        <section className="rounded-3xl border border-sky-100 bg-gradient-to-br from-white to-sky-50 p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-800">Inventario de fruta</p>
              <h1 className="mt-2 text-3xl font-semibold text-slate-900">Almacén y cuarto frío</h1>
              <p className="mt-2 max-w-2xl text-slate-600">
                Revisa cuántas tarimas hay, identifica su lote y registra cada cambio de ubicación.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/produccion"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-sky-200 bg-white px-5 py-3 text-sm font-semibold text-sky-900 hover:bg-sky-50"
              >
                Historial de producción
              </Link>
              <Link
                href="/sorteo"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-900"
              >
                Registrar tarima
              </Link>
            </div>
          </div>
        </section>

        {error && (
          <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>
        )}
        {success && (
          <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</p>
        )}

        <section className="rounded-3xl border border-amber-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">En almacén</h2>
              <p className="mt-1 text-sm text-slate-500">
                Tarimas pendientes de pasar al cuarto frío.
              </p>
            </div>
            <p className="text-2xl font-bold text-amber-800">
              {loading ? "…" : `${inventario.enAlmacen.length} tarimas`}
            </p>
          </div>
          {loading ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Cargando inventario...</p>
          ) : renderTarimas(inventario.enAlmacen, "Cuarto frío")}
        </section>

        <section className="rounded-3xl border border-sky-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">En cuarto frío</h2>
              <p className="mt-1 text-sm text-slate-500">Tarimas que ya están dentro. Se agrupan por lote.</p>
            </div>
            <p className="text-2xl font-bold text-sky-900">
              {loading ? "…" : `${inventario.enCuartoFrio.length} tarimas`}
            </p>
          </div>

          {!loading && tarimasPorLote.size > 0 && (
            <div className="mb-5 flex flex-wrap gap-2">
              {Array.from(tarimasPorLote.entries()).map(([lote, cantidad]) => (
                <span key={lote} className="rounded-full bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-950">
                  {lote}: {cantidad} {cantidad === 1 ? "tarima" : "tarimas"}
                </span>
              ))}
            </div>
          )}

          {loading ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Cargando inventario...</p>
          ) : renderTarimas(inventario.enCuartoFrio, "Producción")}
        </section>
      </div>
    </main>
  );
}
