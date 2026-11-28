"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  getMermasAlmacenAction,
  registrarMermaAlmacenAction,
  type CategoriaMermaAlmacen,
  type MermaAlmacen,
} from "@/components/actions/produccion-fruta.actions";

const categoriasMermaAlmacen: CategoriaMermaAlmacen[] = [
  "Caída de mesa",
  "Para deshidratado",
  "Verde/sin color",
  "Cáscara",
];

function pesoVisible(value: number) {
  return `${value.toLocaleString("es-MX", { maximumFractionDigits: 3 })} kg`;
}

function fechaVisible(value: string) {
  return new Date(value).toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function MermasAlmacenPage() {
  const [registros, setRegistros] = useState<MermaAlmacen[]>([]);
  const [numeroLote, setNumeroLote] = useState("");
  const [tipo, setTipo] = useState<CategoriaMermaAlmacen | "">("");
  const [peso, setPeso] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    getMermasAlmacenAction()
      .then((data) => {
        if (active) setRegistros(data);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el historial de mermas.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const totalesPorCategoria = useMemo(
    () => categoriasMermaAlmacen.map((categoria) => ({
      categoria,
      kilos: registros
        .filter((registro) => registro.tipo === categoria)
        .reduce((total, registro) => total + registro.cantidad_kg, 0),
    })),
    [registros]
  );
  const kilosTotales = useMemo(
    () => registros.reduce((total, registro) => total + registro.cantidad_kg, 0),
    [registros]
  );

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tipo) {
      setError("Selecciona qué tipo de merma se recibió.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const registro = await registrarMermaAlmacenAction({
        numeroLote,
        tipo,
        cantidadKg: Number(peso),
      });
      setRegistros((current) => [registro, ...current]);
      setPeso("");
      setSuccess(`Se registraron ${pesoVisible(registro.cantidad_kg)} de ${registro.tipo} para el lote ${registro.numero_lote}.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el peso de la merma.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-transparent">
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
        <section className="rounded-3xl border border-amber-100 bg-gradient-to-br from-white to-amber-50 p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-800">Recepción y pesaje en almacén</p>
              <h1 className="mt-2 text-3xl font-semibold text-slate-900">Mermas</h1>
              <p className="mt-2 max-w-3xl text-slate-600">
                Registra lo que llega en jabas desde producción usando el lote del papelito. Cada categoría y pesaje
                queda como un registro separado, con fecha y responsable de recepción.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/produccion"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Ver producción
              </Link>
              <Link
                href="/merma-recepcion"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-amber-200 bg-white px-5 py-3 text-sm font-semibold text-amber-900 hover:bg-amber-50"
              >
                Merma de recepción (5%)
              </Link>
            </div>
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

        <section className="rounded-3xl border border-amber-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-slate-900">Registrar pesaje recibido</h2>
            <p className="mt-1 text-sm text-slate-500">
              Anota el lote del papel, selecciona el material y captura el peso que marque la báscula.
            </p>
          </div>

          <form onSubmit={guardar} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1.2fr_1fr_auto] lg:items-end">
            <label className="block text-sm font-medium text-slate-700">
              Lote del papelito
              <input
                type="text"
                required
                maxLength={80}
                value={numeroLote}
                onChange={(event) => setNumeroLote(event.target.value)}
                placeholder="Ej. YA0085"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-100"
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              ¿Qué se recibió?
              <select
                required
                value={tipo}
                onChange={(event) => {
                  const value = event.target.value;
                  setTipo(categoriasMermaAlmacen.find((categoria) => categoria === value) ?? "");
                }}
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-100"
              >
                <option value="" disabled>Selecciona una categoría</option>
                {categoriasMermaAlmacen.map((categoria) => (
                  <option key={categoria} value={categoria}>{categoria}</option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Peso recibido (kg)
              <input
                type="number"
                required
                min="0.001"
                max="99999999999.999"
                step="0.001"
                value={peso}
                onChange={(event) => setPeso(event.target.value)}
                placeholder="0.000"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-100"
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded-xl bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Guardando..." : "Guardar pesaje"}
            </button>
          </form>
          <p className="mt-4 text-xs text-slate-500">
            Se guardará la fecha y el usuario que inició sesión. Si el mismo lote trae varios tipos, registra cada uno por separado.
          </p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <article className="rounded-2xl border border-white bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Total registrado</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{loading ? "…" : pesoVisible(kilosTotales)}</p>
          </article>
          {totalesPorCategoria.map(({ categoria, kilos }) => (
            <article key={categoria} className="rounded-2xl border border-white bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">{categoria}</p>
              <p className="mt-1 text-2xl font-bold text-amber-800">{loading ? "…" : pesoVisible(kilos)}</p>
            </article>
          ))}
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-slate-900">Historial de pesajes</h2>
            <p className="mt-1 text-sm text-slate-500">Se conserva cada recepción por separado para consultar lote, categoría, peso y responsable.</p>
          </div>

          {loading ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Cargando historial...</p>
          ) : registros.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
              Aún no hay pesajes de merma registrados.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 font-medium text-slate-600">Fecha de recepción</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Lote</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Categoría</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Peso</th>
                    <th className="px-4 py-3 font-medium text-slate-600">Recibió</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {registros.map((registro) => (
                    <tr key={registro.id} className="hover:bg-slate-50">
                      <td className="px-4 py-4 whitespace-nowrap text-slate-600">{fechaVisible(registro.created_at)}</td>
                      <td className="px-4 py-4 font-semibold text-slate-900">{registro.numero_lote}</td>
                      <td className="px-4 py-4 text-slate-700">{registro.tipo}</td>
                      <td className="px-4 py-4 font-semibold text-slate-900">{pesoVisible(registro.cantidad_kg)}</td>
                      <td className="px-4 py-4 text-slate-600">{registro.registrado_por}</td>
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
