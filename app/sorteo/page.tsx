"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  crearSorteoAction,
  getCortesParaSorteoAction,
  getSorteosAction,
  type CorteParaSorteo,
  type Sorteo,
} from "@/components/actions/sorteo.actions";

function fechaVisible(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });
}

function numeroLote(numeroLotes: number) {
  return `YA${String(numeroLotes).padStart(4, "0")}`;
}

function kilosVisible(value: number) {
  return value.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  });
}

export default function SorteoPage() {
  const [cortes, setCortes] = useState<CorteParaSorteo[]>([]);
  const [sorteos, setSorteos] = useState<Sorteo[]>([]);
  const [corteId, setCorteId] = useState("");
  const [numeroTarima, setNumeroTarima] = useState("");
  const [cantidadKg, setCantidadKg] = useState("");
  const [sorteoParaImprimir, setSorteoParaImprimir] = useState<Sorteo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadInitialData() {
      const errors: string[] = [];
      try {
        const cortesData = await getCortesParaSorteoAction();
        if (mounted) setCortes(cortesData);
      } catch (loadError: unknown) {
        console.error("No se pudieron cargar los lotes para sorteo:", loadError);
        errors.push(loadError instanceof Error ? loadError.message : "No se pudieron cargar los lotes.");
      }

      try {
        const sorteosData = await getSorteosAction();
        if (mounted) setSorteos(sorteosData);
      } catch (loadError: unknown) {
        console.error("No se pudieron cargar los sorteos:", loadError);
        errors.push(loadError instanceof Error ? loadError.message : "No se pudieron cargar los sorteos.");
      }

      if (mounted) {
        setError(errors.join(" "));
        setLoading(false);
      }
    }

    void loadInitialData();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!sorteoParaImprimir) return;

    const clearPrintSelection = () => setSorteoParaImprimir(null);
    window.addEventListener("afterprint", clearPrintSelection);
    window.print();

    return () => window.removeEventListener("afterprint", clearPrintSelection);
  }, [sorteoParaImprimir]);

  const corteSeleccionado = useMemo(
    () => cortes.find((corte) => corte.id === corteId) ?? null,
    [cortes, corteId]
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const nuevoSorteo = await crearSorteoAction({
        registroCorteId: corteId,
        numeroTarima,
        cantidadKg: Number(cantidadKg),
      });
      setSorteos((current) => [nuevoSorteo, ...current]);
      setCorteId("");
      setNumeroTarima("");
      setCantidadKg("");
      setSuccess(
        `Tarima ${nuevoSorteo.numero_tarima} guardada en el lote ${nuevoSorteo.numero_lote}. Busca su registro en “Hojas guardadas” y selecciona “Imprimir hoja”.`
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el sorteo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <main className="sorteo-screen min-h-screen bg-transparent">
        <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
          <section className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50/60 p-5 shadow-sm sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-emerald-800">M. López · Almacén</p>
                <h1 className="mt-1 text-3xl font-semibold text-slate-900">Sorteo de fruta</h1>
                <p className="mt-2 max-w-2xl text-slate-600">
                  Registra el lote y el peso de cada tarima para crear su hoja de identificación.
                </p>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-white bg-white/90 px-5 py-4 shadow-sm">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-2xl" aria-hidden="true">📄</span>
                <div>
                <p className="text-sm font-medium text-slate-500">Tarimas registradas</p>
                <p className="mt-1 text-3xl font-bold text-emerald-900">{sorteos.length}</p>
                </div>
              </div>
            </div>
          </section>

          <section aria-label="Pasos para registrar una tarima" className="grid gap-3 sm:grid-cols-3">
            {[
              { number: "1", title: "Elige el lote", detail: "Selecciona la recepción de fruta." },
              { number: "2", title: "Anota los datos", detail: "Escribe el número de tarima y su peso." },
              { number: "3", title: "Guarda e imprime", detail: "Guarda el registro y luego imprime la hoja." },
            ].map((step) => (
              <div key={step.number} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-sm font-bold text-white">
                  {step.number}
                </span>
                <div>
                  <p className="font-semibold text-slate-800">{step.title}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{step.detail}</p>
                </div>
              </div>
            ))}
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-5">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Nuevo registro</p>
              <h2 className="mt-1 text-xl font-semibold text-slate-900">Datos de la tarima</h2>
              <p className="mt-1 text-sm text-slate-600">Los campos con * son necesarios para guardar.</p>
            </div>

            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Lote de fruta *
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  Elige la recepción de fruta. El número de lote y la fecha se llenan automáticamente.
                </span>
                <select
                  required
                  value={corteId}
                  onChange={(event) => setCorteId(event.target.value)}
                  disabled={loading || cortes.length === 0}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-100"
                >
                  <option value="">
                    {loading ? "Cargando recepciones..." : cortes.length === 0 ? "No hay recepciones disponibles" : "Selecciona una recepción"}
                  </option>
                  {cortes.map((corte) => (
                    <option key={corte.id} value={corte.id}>
                      {numeroLote(corte.numero_lotes)} · Recepción #{corte.numero_registro} · {fechaVisible(corte.fecha)}
                    </option>
                  ))}
                </select>
                {corteSeleccionado && (
                  <span className="mt-2 block rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                    Se registrará en el lote <strong>{numeroLote(corteSeleccionado.numero_lotes)}</strong>, recibido el{" "}
                    <strong>{fechaVisible(corteSeleccionado.fecha)}</strong>.
                  </span>
                )}
              </label>

              <label className="text-sm font-medium text-slate-700">
                Número o identificación de la tarima *
                <input
                  required
                  maxLength={60}
                  value={numeroTarima}
                  onChange={(event) => setNumeroTarima(event.target.value)}
                  placeholder="Ej. 1"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">Escribe el número que aparece en la tarima.</span>
              </label>

              <label className="text-sm font-medium text-slate-700">
                Peso de la fruta en kilogramos *
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={cantidadKg}
                  onChange={(event) => setCantidadKg(event.target.value)}
                  placeholder="Ej. 232.88"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">Usa el peso de la báscula. Se permiten decimales.</span>
              </label>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                <p className="text-sm font-semibold text-slate-800">Resumen de la hoja</p>
                {corteSeleccionado && numeroTarima.trim() && Number(cantidadKg) > 0 ? (
                  <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-slate-500">Lote</dt>
                      <dd className="font-semibold text-slate-900">{numeroLote(corteSeleccionado.numero_lotes)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Tarima</dt>
                      <dd className="font-semibold text-slate-900">{numeroTarima.trim()}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Peso</dt>
                      <dd className="font-semibold text-slate-900">{kilosVisible(Number(cantidadKg))} kg</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-1 text-sm text-slate-600">Completa los datos para revisar aquí la información antes de guardar.</p>
                )}
              </div>

              {error && (
                <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 sm:col-span-2">
                  {error}
                </p>
              )}
              {success && (
                <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 sm:col-span-2">
                  {success}
                </p>
              )}

              <div className="flex justify-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={saving || loading || cortes.length === 0}
                  className="min-h-12 w-full rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-700/30 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {saving ? "Guardando registro..." : "Guardar tarima"}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-5">
              <h2 className="text-xl font-semibold text-slate-900">Hojas guardadas</h2>
              <p className="mt-1 text-sm text-slate-500">
                Busca la tarima que necesitas y selecciona <strong>Imprimir hoja</strong> para abrir las opciones de impresión.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-emerald-50/70">
                  <tr>
                    <th className="px-4 py-3 font-medium text-slate-600">Lote</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Recibido</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Tarima</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Peso</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Hoja</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {loading ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Cargando hojas guardadas...</td></tr>
                  ) : sorteos.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Todavía no hay hojas. Registra una tarima usando el formulario de arriba.</td></tr>
                  ) : sorteos.map((sorteo) => (
                    <tr key={sorteo.id} className="hover:bg-slate-50">
                      <td className="px-4 py-4 font-semibold text-slate-800">{sorteo.numero_lote}</td>
                      <td className="px-4 py-4 text-slate-600">{fechaVisible(sorteo.fecha_recepcion)}</td>
                      <td className="px-4 py-4 text-slate-600">{sorteo.numero_tarima}</td>
                      <td className="px-4 py-4 text-slate-600">{kilosVisible(sorteo.cantidad_kg)} kg</td>
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => setSorteoParaImprimir(sorteo)}
                          aria-label={`Imprimir hoja de la tarima ${sorteo.numero_tarima}, lote ${sorteo.numero_lote}`}
                          className="min-h-10 rounded-lg border border-emerald-700 px-3 py-2 font-semibold text-emerald-800 transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-700/20"
                        >
                          Imprimir hoja
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>

      {sorteoParaImprimir && (
        <div className="sorteo-print-root" aria-hidden="true">
          <article className="sorteo-ticket">
            <header className="sorteo-ticket-header">
              <div className="sorteo-ticket-brand">FreshPack</div>
              <div className="sorteo-ticket-company">
                <strong>Empacadora de Mango del Noroeste S.A. de C.V.</strong>
                <span>Manual de Almacén de Materia Prima · MPP01-A1</span>
              </div>
            </header>
            <div className="sorteo-ticket-body">
              <aside className="sorteo-ticket-kind">CONVENCIONAL</aside>
              <div className="sorteo-ticket-fields">
                <section className="sorteo-ticket-field sorteo-ticket-lot">
                  <h2>LOTE</h2>
                  <p>{sorteoParaImprimir.numero_lote}</p>
                </section>
                <section className="sorteo-ticket-field sorteo-ticket-date">
                  <h2>FECHA DE RECEPCIÓN</h2>
                  <p>{fechaVisible(sorteoParaImprimir.fecha_recepcion)}</p>
                </section>
                <section className="sorteo-ticket-field sorteo-ticket-pallet">
                  <h2>TARIMA</h2>
                  <p>{sorteoParaImprimir.numero_tarima}</p>
                </section>
                <section className="sorteo-ticket-field sorteo-ticket-weight">
                  <h2>CANTIDAD EN KG</h2>
                  <p>{kilosVisible(sorteoParaImprimir.cantidad_kg)}</p>
                </section>
              </div>
            </div>
          </article>
        </div>
      )}
    </>
  );
}
