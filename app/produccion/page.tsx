"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  getMermasAlmacenAction,
  getKilosEmbarcadosPorLoteAction,
  getProduccionTarimasAction,
  type MermaAlmacen,
  type TarimaProduccion,
} from "@/components/actions/produccion-fruta.actions";

function fechaRecepcionVisible(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function fechaHoraVisible(value: string) {
  if (!value) return "—";
  return new Date(value).toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function pesoVisible(value: number) {
  return `${value.toLocaleString("es-MX", { maximumFractionDigits: 3 })} kg`;
}

export default function ProduccionFrutaPage() {
  const [tarimas, setTarimas] = useState<TarimaProduccion[]>([]);
  const [mermas, setMermas] = useState<MermaAlmacen[]>([]);
  const [kilosEmbarcadosPorLote, setKilosEmbarcadosPorLote] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getProduccionTarimasAction(),
      getMermasAlmacenAction(),
      getKilosEmbarcadosPorLoteAction(),
    ])
      .then(([tarimasData, mermasData, embarquesData]) => {
        if (active) {
          setTarimas(tarimasData);
          setMermas(mermasData);
          setKilosEmbarcadosPorLote(embarquesData);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "No se pudo cargar producción.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const kilosEntrada = useMemo(
    () => tarimas.reduce((total, tarima) => total + tarima.cantidad_kg, 0),
    [tarimas]
  );
  const lotesEnProduccion = useMemo(
    () => new Set(tarimas.map((tarima) => tarima.numero_lote)).size,
    [tarimas]
  );
  const resumenPorLote = useMemo(() => {
    const resumen = new Map<string, { enviados: number; merma: number; embarcado: number }>();
    for (const tarima of tarimas) {
      const actual = resumen.get(tarima.numero_lote) ?? { enviados: 0, merma: 0, embarcado: 0 };
      actual.enviados += tarima.cantidad_kg;
      resumen.set(tarima.numero_lote, actual);
    }
    for (const registro of mermas) {
      const actual = resumen.get(registro.numero_lote);
      if (actual) actual.merma += registro.cantidad_kg;
    }
    for (const [lote, actual] of resumen) {
      actual.embarcado = kilosEmbarcadosPorLote[lote] ?? 0;
    }
    return [...resumen.entries()]
      .map(([lote, cantidades]) => ({
        lote,
        ...cantidades,
        restante: Math.max(0, cantidades.enviados - cantidades.merma - cantidades.embarcado),
      }))
      .sort((a, b) => a.lote.localeCompare(b.lote, "es-MX", { numeric: true }));
  }, [kilosEmbarcadosPorLote, mermas, tarimas]);
  const kilosMerma = useMemo(
    () => resumenPorLote.reduce((total, lote) => total + lote.merma, 0),
    [resumenPorLote]
  );
  const kilosRestantes = useMemo(
    () => resumenPorLote.reduce((total, lote) => total + lote.restante, 0),
    [resumenPorLote]
  );
  const kilosEmbarcados = useMemo(
    () => resumenPorLote.reduce((total, lote) => total + lote.embarcado, 0),
    [resumenPorLote]
  );

  return (
    <main className="min-h-screen bg-transparent">
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <section className="rounded-3xl border border-sky-100 bg-gradient-to-br from-white to-sky-50 p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-800">Fruta enviada a proceso</p>
              <h1 className="mt-2 text-3xl font-semibold text-slate-900">Producción</h1>
              <p className="mt-2 max-w-2xl text-slate-600">
                Historial de tarimas que salieron del cuarto frío. El saldo por lote descuenta tanto las mermas
                recibidas en Almacén como los kilos registrados en embarques.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/mermas"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-amber-700 px-5 py-3 text-sm font-semibold text-white hover:bg-amber-800"
              >
                Registrar merma recibida
              </Link>
              <Link
                href="/embarques"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-900"
              >
                Ver embarques
              </Link>
            </div>
          </div>
        </section>

        {error && (
          <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        )}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <article className="rounded-2xl border border-white bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Tarimas enviadas a producción</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{loading ? "…" : tarimas.length}</p>
          </article>
          <article className="rounded-2xl border border-white bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Kilos enviados a producción</p>
            <p className="mt-1 text-2xl font-bold text-sky-900">{loading ? "…" : pesoVisible(kilosEntrada)}</p>
          </article>
          <article className="rounded-2xl border border-white bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Merma pesada en almacén</p>
            <p className="mt-1 text-2xl font-bold text-amber-800">{loading ? "…" : pesoVisible(kilosMerma)}</p>
          </article>
          <article className="rounded-2xl border border-white bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Kilos enviados en embarques</p>
            <p className="mt-1 text-2xl font-bold text-sky-800">{loading ? "…" : pesoVisible(kilosEmbarcados)}</p>
          </article>
          <article className="rounded-2xl border border-white bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Saldo disponible en producción</p>
            <p className="mt-1 text-2xl font-bold text-emerald-800">{loading ? "…" : pesoVisible(kilosRestantes)}</p>
          </article>
        </section>

        <section className="rounded-3xl border border-amber-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-slate-900">Saldo por lote</h2>
            <p className="mt-1 text-sm text-slate-500">
              Los kilos de cada embarque y de las mermas recibidas se descuentan del lote correspondiente.
            </p>
          </div>
          {loading ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Calculando saldos...</p>
          ) : resumenPorLote.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
              Aún no hay lotes enviados a producción.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 font-medium text-slate-600">Lote</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Kilos enviados</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Merma recibida</th>
                    <th className="px-4 py-3 font-medium text-slate-600">En embarques</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Saldo en producción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {resumenPorLote.map((registro) => (
                    <tr key={registro.lote} className="hover:bg-slate-50">
                      <td className="px-4 py-4 font-semibold text-slate-900">{registro.lote}</td>
                      <td className="px-4 py-4 text-slate-700">{pesoVisible(registro.enviados)}</td>
                      <td className="px-4 py-4 text-amber-800">{pesoVisible(registro.merma)}</td>
                      <td className="px-4 py-4 text-sky-800">{pesoVisible(registro.embarcado)}</td>
                      <td className="px-4 py-4 font-semibold text-emerald-800">{pesoVisible(registro.restante)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-slate-500">
            {loading ? "" : `${lotesEnProduccion} ${lotesEnProduccion === 1 ? "lote" : "lotes"} en producción.`}
          </p>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-slate-900">Tarimas enviadas</h2>
            <p className="mt-1 text-sm text-slate-500">Se agregan al registrar “Salida a producción” en Cuarto frío.</p>
          </div>

          {loading ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
              Cargando historial...
            </p>
          ) : tarimas.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
              Todavía no hay tarimas enviadas a producción.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 font-medium text-slate-600">Lote</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Tarima</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Fecha de recepción</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Fecha de salida a producción</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Peso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tarimas.map((tarima) => (
                    <tr key={tarima.id} className="hover:bg-slate-50">
                      <td className="px-4 py-4 font-semibold text-slate-900">{tarima.numero_lote}</td>
                      <td className="px-4 py-4 text-slate-700">{tarima.numero_tarima}</td>
                      <td className="px-4 py-4 text-slate-600">{fechaRecepcionVisible(tarima.fecha_recepcion)}</td>
                      <td className="px-4 py-4 text-slate-600">{fechaHoraVisible(tarima.salida_cuarto_frio_at)}</td>
                      <td className="px-4 py-4 text-slate-600">{pesoVisible(tarima.cantidad_kg)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
