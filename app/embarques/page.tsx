"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  getEmbarquesAction,
  getLotesParaEmbarqueAction,
  registrarEmbarqueAction,
  type Embarque,
  type DetalleEmbarque,
  type LoteEmbarque,
} from "@/components/actions/produccion-fruta.actions";

function fechaLocalHoy() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fechaVisible(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function EmbarquesPage() {
  const [embarques, setEmbarques] = useState<Embarque[]>([]);
  const [lotesDisponibles, setLotesDisponibles] = useState<LoteEmbarque[]>([]);
  const [fecha, setFecha] = useState(fechaLocalHoy);
  const [cantidadPalets, setCantidadPalets] = useState("1");
  const [detalle, setDetalle] = useState<DetalleEmbarque[]>([]);
  const [destino, setDestino] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function cargarDatos() {
    const [embarquesData, lotesData] = await Promise.all([
      getEmbarquesAction(),
      getLotesParaEmbarqueAction(),
    ]);
    setEmbarques(embarquesData);
    setLotesDisponibles(lotesData);
    setDetalle((current) => current.filter((item) =>
      lotesData.some((lote) => lote.numero_lote === item.numero_lote)
    ));
  }

  useEffect(() => {
    let active = true;
    Promise.all([getEmbarquesAction(), getLotesParaEmbarqueAction()])
      .then(([embarquesData, lotesData]) => {
        if (!active) return;
        setEmbarques(embarquesData);
        setLotesDisponibles(lotesData);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los embarques.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const palets = Number(cantidadPalets);
  const cajas = useMemo(
    () => (Number.isSafeInteger(palets) && palets > 0 ? palets * 126 : 0),
    [palets]
  );
  const cajasAsignadas = detalle.reduce((total, item) => total + item.cantidad_cajas, 0);

  function alternarLote(lote: string) {
    setDetalle((current) => {
      const existing = current.find((item) => item.numero_lote === lote);
      return existing
        ? current.filter((item) => item.numero_lote !== lote)
        : [...current, { numero_lote: lote, cantidad_cajas: 0, cantidad_kg: 0 }];
    });
    setError("");
    setSuccess("");
  }

  function actualizarDetalle(lote: string, campo: "cantidad_cajas" | "cantidad_kg", value: string) {
    const cantidad = value === "" ? 0 : Number(value);
    setDetalle((current) => current.map((item) =>
      item.numero_lote === lote ? { ...item, [campo]: cantidad } : item
    ));
    setError("");
    setSuccess("");
  }

  async function guardarEmbarque(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await registrarEmbarqueAction({
        fecha,
        cantidadPalets: palets,
        detalle,
        destino,
      });
      await cargarDatos();
      setSuccess(`Embarque registrado: ${palets} ${palets === 1 ? "palet" : "palets"} y ${cajas} cajas.`);
      setCantidadPalets("1");
      setDetalle([]);
      setDestino("");
      setFecha(fechaLocalHoy());
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo registrar el embarque.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-transparent">
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
        <section className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50 p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-800">Salida de producto empacado</p>
              <h1 className="mt-2 text-3xl font-semibold text-slate-900">Embarques</h1>
              <p className="mt-2 max-w-3xl text-slate-600">
                Registra fecha, palets, cajas y lotes incluidos. Cada palet corresponde exactamente a 126 cajas.
              </p>
            </div>
            <Link
              href="/produccion"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-white px-5 py-3 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
            >
              Ver producción
            </Link>
          </div>
        </section>

        {error && (
          <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {success}
          </p>
        )}

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-semibold text-slate-900">Registrar embarque</h2>
          <p className="mt-1 text-sm text-slate-500">
            Captura las cajas y los kilos enviados de cada lote. El peso se descontará del saldo de Producción.
          </p>

          <form onSubmit={guardarEmbarque} className="mt-5 space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-sm font-medium text-slate-700">
                Fecha de embarque
                <input
                  type="date"
                  required
                  value={fecha}
                  onChange={(event) => setFecha(event.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Cantidad de palets
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={cantidadPalets}
                  onChange={(event) => setCantidadPalets(event.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
                <p className="text-sm font-medium text-emerald-900">Total de cajas</p>
                <p className="mt-1 text-2xl font-bold text-emerald-900">{cajas || "—"}</p>
                <p className="text-xs text-emerald-800">
                  Asignadas: {cajasAsignadas} / {cajas} cajas (126 por palet)
                </p>
              </div>
            </div>

            <label className="block max-w-xl text-sm font-medium text-slate-700">
              Cliente o destino (opcional)
              <input
                type="text"
                maxLength={120}
                value={destino}
                onChange={(event) => setDestino(event.target.value)}
                placeholder="Nombre del cliente o destino"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </label>

            <fieldset>
              <legend className="text-sm font-semibold text-slate-800">
                Lotes incluidos ({detalle.length} seleccionados)
              </legend>
              {loading ? (
                <p className="mt-2 text-sm text-slate-500">Cargando lotes de producción...</p>
              ) : lotesDisponibles.length === 0 ? (
                <p className="mt-2 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
                  No hay lotes con saldo disponible en Producción.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {lotesDisponibles.map((loteDisponible) => {
                    const lote = loteDisponible.numero_lote;
                    const asignacion = detalle.find((item) => item.numero_lote === lote);
                    const selected = Boolean(asignacion);
                    return (
                      <div
                        key={lote}
                        className={`rounded-xl border p-4 ${
                          selected
                            ? "border-emerald-300 bg-emerald-50/60"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => alternarLote(lote)}
                              className="h-4 w-4 accent-emerald-800"
                            />
                            Lote {lote}
                          </label>
                          <span className="text-sm text-slate-600">
                            Disponible: {loteDisponible.kilos_disponibles.toLocaleString("es-MX", { maximumFractionDigits: 3 })} kg
                          </span>
                        </div>
                        {asignacion && (
                          <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <label className="text-sm font-medium text-slate-700">
                              Cajas de este lote
                              <input
                                type="number"
                                min="1"
                                step="1"
                                required
                                value={asignacion.cantidad_cajas || ""}
                                onChange={(event) => actualizarDetalle(lote, "cantidad_cajas", event.target.value)}
                                className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                              />
                            </label>
                            <label className="text-sm font-medium text-slate-700">
                              Kilos enviados de este lote
                              <input
                                type="number"
                                min="0.001"
                                max={loteDisponible.kilos_disponibles}
                                step="0.001"
                                required
                                value={asignacion.cantidad_kg || ""}
                                onChange={(event) => actualizarDetalle(lote, "cantidad_kg", event.target.value)}
                                className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </fieldset>

            <button
              type="submit"
              disabled={
                saving ||
                loading ||
                lotesDisponibles.length === 0 ||
                detalle.length === 0 ||
                detalle.some((item) => item.cantidad_cajas < 1 || item.cantidad_kg <= 0) ||
                cajasAsignadas !== cajas
              }
              className="min-h-11 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Guardando..." : "Guardar embarque"}
            </button>
          </form>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-slate-900">Historial de embarques</h2>
            <p className="mt-1 text-sm text-slate-500">
              Se conserva el historial de palets, cajas y kilos registrados para cada lote.
            </p>
          </div>

          {loading ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Cargando embarques...</p>
          ) : embarques.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
              Aún no se han registrado embarques.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 font-medium text-slate-600">Fecha</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Palets</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Cajas</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Lotes</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Cliente/destino</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {embarques.map((embarque) => (
                    <tr key={embarque.id} className="align-top hover:bg-slate-50">
                      <td className="px-4 py-4 text-slate-700">{fechaVisible(embarque.fecha_embarque)}</td>
                      <td className="px-4 py-4 font-semibold text-slate-900">{embarque.cantidad_palets}</td>
                      <td className="px-4 py-4 text-slate-700">{embarque.cantidad_cajas}</td>
                      <td className="px-4 py-4">
                        <div className="flex max-w-md flex-wrap gap-1.5">
                          {embarque.lotes.map((lote) => (
                            <span key={lote} className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-900">
                              {lote}
                            </span>
                          ))}
                          {embarque.detalle.length > 0 ? (
                            <ul className="mt-2 w-full space-y-1 text-xs text-slate-600">
                              {embarque.detalle.map((item) => (
                                <li key={item.numero_lote}>
                                  Lote {item.numero_lote}: {item.cantidad_cajas} cajas ·{" "}
                                  {item.cantidad_kg.toLocaleString("es-MX", { maximumFractionDigits: 3 })} kg
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="mt-2 block w-full text-xs text-slate-500">
                              Registro histórico sin desglose de kilos.
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-slate-600">{embarque.destino || "—"}</td>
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
