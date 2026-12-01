"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import {
  getRegistrosCorteAction,
  type RegistroCorte,
} from "@/components/actions/cortes.actions";

type TipoGrafica = "pastel" | "barras" | "linea";

const coloresGrafica = [
  "#b45309",
  "#d97706",
  "#f59e0b",
  "#eab308",
  "#65a30d",
  "#0d9488",
  "#0284c7",
  "#7c3aed",
];

function displayDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatKilos(value: number) {
  return new Intl.NumberFormat("es-MX", { maximumFractionDigits: 3 }).format(value);
}

export default function MermaRecepcionPage() {
  const [registros, setRegistros] = useState<RegistroCorte[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tipoGrafica, setTipoGrafica] = useState<TipoGrafica>("barras");
  const [mermaSeleccionadaId, setMermaSeleccionadaId] = useState<string | null>(null);
  const [diferenciaSeleccionadaId, setDiferenciaSeleccionadaId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getRegistrosCorteAction()
      .then((data) => {
        if (active) setRegistros(data);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el historial de recepciones.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const chartRegistros = useMemo(
    () => registros.slice(0, 30).reverse(),
    [registros]
  );
  const mermaSeleccionada = chartRegistros.find((registro) => registro.id === mermaSeleccionadaId);
  const diferenciaSeleccionada = chartRegistros.find((registro) => registro.id === diferenciaSeleccionadaId);
  const maxMerma = useMemo(
    () => Math.max(...chartRegistros.map((registro) => registro.merma_5_kg), 0),
    [chartRegistros]
  );
  const maxDiferencia = useMemo(
    () => Math.max(...chartRegistros.map((registro) => Math.abs(registro.diferencia_kg)), 0),
    [chartRegistros]
  );
  const totalMermaMostrada = useMemo(
    () => chartRegistros.reduce((total, registro) => total + registro.merma_5_kg, 0),
    [chartRegistros]
  );
  const totalMermaHistorial = useMemo(
    () => registros.reduce((total, registro) => total + registro.merma_5_kg, 0),
    [registros]
  );
  const porcionesPastel = useMemo(() => {
    const principales = [...chartRegistros]
      .sort((a, b) => b.merma_5_kg - a.merma_5_kg)
      .slice(0, 7)
      .map((registro) => ({
        etiqueta: `Recepción #${registro.numero_registro}`,
        kilos: registro.merma_5_kg,
      }));
    const kilosOtros = chartRegistros
      .slice()
      .sort((a, b) => b.merma_5_kg - a.merma_5_kg)
      .slice(7)
      .reduce((total, registro) => total + registro.merma_5_kg, 0);

    return kilosOtros > 0
      ? [...principales, { etiqueta: "Otras recepciones", kilos: kilosOtros }]
      : principales;
  }, [chartRegistros]);
  const pastelStyle = useMemo(() => {
    const { segmentos } = porcionesPastel.reduce<{
      segmentos: string[];
      fin: number;
    }>(
      (acumulado, porcion, index) => {
        const fin = acumulado.fin + (totalMermaMostrada > 0 ? (porcion.kilos / totalMermaMostrada) * 100 : 0);
        return {
          fin,
          segmentos: [
            ...acumulado.segmentos,
            `${coloresGrafica[index % coloresGrafica.length]} ${acumulado.fin}% ${fin}%`,
          ],
        };
      },
      { segmentos: [], fin: 0 }
    );
    return { background: `conic-gradient(${segmentos.join(", ")})` } satisfies CSSProperties;
  }, [porcionesPastel, totalMermaMostrada]);

  return (
    <main className="min-h-screen bg-transparent">
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <section className="rounded-3xl border border-amber-100 bg-gradient-to-br from-white to-amber-50/70 p-5 shadow-sm sm:p-7">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-800">
            M. López · Recepción de fruta
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Merma de recepción
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Consulta el 5% de merma calculada para cada recepción según su peso de campo.
            La gráfica se actualiza al registrar o editar recepciones.
          </p>
        </section>

        {error ? (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        {loading ? (
          <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
            Cargando historial de recepciones...
          </section>
        ) : error ? null : registros.length === 0 ? (
          <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
            Todavía no hay recepciones registradas para mostrar.
          </section>
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-3">
              <article className="rounded-2xl border border-white bg-white p-5 shadow-sm">
                <p className="text-sm text-slate-500">Recepciones en historial</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{registros.length}</p>
              </article>
              <article className="rounded-2xl border border-white bg-white p-5 shadow-sm">
                <p className="text-sm text-slate-500">Merma total del historial</p>
                <p className="mt-1 text-2xl font-bold text-amber-800">{formatKilos(totalMermaHistorial)} kg</p>
              </article>
              <article className="rounded-2xl border border-white bg-white p-5 shadow-sm">
                <p className="text-sm text-slate-500">Merma en las últimas {chartRegistros.length}</p>
                <p className="mt-1 text-2xl font-bold text-amber-800">{formatKilos(totalMermaMostrada)} kg</p>
              </article>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Merma calculada (5%) por recepción</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Cada recepción muestra el 5% del peso de campo. Se visualizan hasta las últimas 30; desliza para recorrerlas.
                    En barras, toca una columna en el teléfono para ver sus datos.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2" aria-label="Tipo de gráfica">
                  {([
                    ["pastel", "Pastel"],
                    ["barras", "Barras"],
                    ["linea", "Línea"],
                  ] as const).map(([tipo, etiqueta]) => (
                    <button
                      key={tipo}
                      type="button"
                      aria-pressed={tipoGrafica === tipo}
                      onClick={() => setTipoGrafica(tipo)}
                      className={`min-h-10 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                        tipoGrafica === tipo
                          ? "bg-amber-700 text-white"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-amber-50"
                      }`}
                    >
                      {etiqueta}
                    </button>
                  ))}
                </div>
              </div>

              {tipoGrafica === "pastel" ? (
                <div>
                  <p className="mb-4 text-sm text-slate-600">
                    Cada color representa una recepción. El número identifica el registro, los kg muestran su merma calculada
                    y el porcentaje indica qué parte del total representa. “Otras recepciones” reúne las recepciones restantes
                    para que la gráfica sea más fácil de leer.
                  </p>
                  <div className="grid gap-6 md:grid-cols-[minmax(220px,300px)_1fr] md:items-center">
                    <div
                      role="img"
                      aria-label={`Distribución de merma en las últimas ${chartRegistros.length} recepciones; se muestran las 7 principales y el resto como otras recepciones.`}
                      className="mx-auto aspect-square w-full max-w-[280px] rounded-full"
                      style={pastelStyle}
                    />
                    <ul className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
                      {porcionesPastel.map((porcion, index) => {
                        const porcentaje = totalMermaMostrada > 0
                          ? (porcion.kilos / totalMermaMostrada) * 100
                          : 0;
                        return (
                          <li
                            key={porcion.etiqueta}
                            title={`${porcion.etiqueta}: ${formatKilos(porcion.kilos)} kg (${porcentaje.toFixed(1)}%)`}
                            className="flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"
                          >
                            <span
                              aria-hidden="true"
                              className="h-3 w-3 shrink-0 rounded-full"
                              style={{ backgroundColor: coloresGrafica[index % coloresGrafica.length] }}
                            />
                            <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
                              {porcion.etiqueta}
                            </span>
                            <span className="shrink-0 text-right text-slate-600">
                              {formatKilos(porcion.kilos)} kg · {porcentaje.toFixed(1)}%
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              ) : tipoGrafica === "barras" ? (
                <div className="overflow-x-auto pb-2">
                  <div
                    role="group"
                    aria-label={`Gráfica de barras de las últimas ${chartRegistros.length} recepciones`}
                    className="flex h-72 min-w-max items-end gap-3 border-b border-slate-300 px-2"
                  >
                    {chartRegistros.map((registro) => {
                      const barHeight = maxMerma > 0
                        ? Math.max((registro.merma_5_kg / maxMerma) * 100, 2)
                        : 0;
                      return (
                        <button
                          key={registro.id}
                          type="button"
                          aria-pressed={mermaSeleccionadaId === registro.id}
                          aria-label={`Recepción ${registro.numero_registro}: ${formatKilos(registro.merma_5_kg)} kilos, ${registro.numero_lotes} lotes`}
                          onClick={() => setMermaSeleccionadaId((current) => current === registro.id ? null : registro.id)}
                          className="group relative flex h-full w-[4.5rem] shrink-0 flex-col items-center justify-end gap-2 rounded-t-md outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2"
                        >
                          <span className="whitespace-nowrap text-xs font-semibold text-amber-900">
                            {formatKilos(registro.merma_5_kg)}
                          </span>
                          <span className="flex h-48 w-full items-end justify-center">
                            <span
                              aria-hidden="true"
                              className="w-full max-w-10 rounded-t-md bg-gradient-to-t from-amber-600 to-yellow-400 transition-all group-hover:brightness-110 group-focus-visible:brightness-110"
                              style={{ height: `${barHeight}%` }}
                            />
                          </span>
                          <span className="text-xs font-semibold text-slate-700">#{registro.numero_registro}</span>
                          <span className="whitespace-nowrap text-[10px] text-slate-500">
                            {displayDate(registro.fecha)}
                          </span>
                          <span className="pointer-events-none absolute bottom-16 left-1/2 z-10 hidden w-max -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-left text-xs text-white shadow-lg group-hover:block group-focus-visible:block">
                            <span className="block font-semibold">Recepción #{registro.numero_registro}</span>
                            <span className="block">Lotes: {registro.numero_lotes}</span>
                            <span className="block">{formatKilos(registro.merma_5_kg)} kg</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto pb-2">
                  <svg
                    role="group"
                    aria-label={`Gráfica de línea de las últimas ${chartRegistros.length} recepciones`}
                    viewBox={`0 0 ${Math.max(chartRegistros.length * 88, 440)} 260`}
                    className="h-72 min-w-[440px]"
                  >
                    {chartRegistros.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="#d97706"
                        strokeWidth="3"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={chartRegistros
                          .map((registro, index) => {
                            const x = index * 88 + 44;
                            const y = 210 - (maxMerma > 0 ? (registro.merma_5_kg / maxMerma) * 170 : 0);
                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />
                    )}
                    {chartRegistros.map((registro, index) => {
                      const x = index * 88 + 44;
                      const y = 210 - (maxMerma > 0 ? (registro.merma_5_kg / maxMerma) * 170 : 0);
                      return (
                        <g key={registro.id}>
                          <circle
                            cx={x}
                            cy={y}
                            r="6"
                            fill="#b45309"
                            tabIndex={0}
                            aria-label={`Recepción ${registro.numero_registro}: ${formatKilos(registro.merma_5_kg)} kilos, ${registro.numero_lotes} lotes`}
                          >
                            <title>{`Recepción #${registro.numero_registro} · Lotes: ${registro.numero_lotes} · ${formatKilos(registro.merma_5_kg)} kg`}</title>
                          </circle>
                          <text
                            x={x}
                            y="238"
                            textAnchor="middle"
                            className="fill-slate-700 text-[11px] font-medium"
                          >
                            #{registro.numero_registro}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
              {tipoGrafica === "barras" && mermaSeleccionada && (
                <div role="status" className="mt-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <div className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    <p className="font-semibold text-slate-900">Recepción #{mermaSeleccionada.numero_registro}</p>
                    <p className="text-slate-700">Fecha: {displayDate(mermaSeleccionada.fecha)}</p>
                    <p className="text-slate-700">Lotes: {mermaSeleccionada.numero_lotes}</p>
                    <p className="font-semibold text-amber-900">Merma: {formatKilos(mermaSeleccionada.merma_5_kg)} kg</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMermaSeleccionadaId(null)}
                    className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-white"
                  >
                    Cerrar
                  </button>
                </div>
              )}
            </section>
            <div className="flex items-center gap-3 pt-2" aria-hidden="true">
              <span className="h-px flex-1 bg-slate-300" />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                Diferencia de peso
              </span>
              <span className="h-px flex-1 bg-slate-300" />
            </div>
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-5">
                <h2 className="text-lg font-bold text-slate-900">Peso a favor o faltante por recepción</h2>
                <p className="mt-1 text-sm text-slate-600">
                  La línea central es 0 kg. Verde hacia arriba indica peso a favor; rojo hacia abajo, faltante.
                  Se muestran las últimas {chartRegistros.length} recepciones; en teléfono, toca una barra para ver sus datos.
                </p>
              </div>
              <div className="overflow-x-auto pb-2">
                <div
                  role="group"
                  aria-label={`Gráfica de diferencias de peso para las últimas ${chartRegistros.length} recepciones`}
                  className="flex h-72 min-w-max items-end gap-3 border-b border-slate-300 px-2"
                >
                  {chartRegistros.map((registro) => {
                    const diferencia = registro.diferencia_kg;
                    const altura = maxDiferencia > 0
                      ? Math.min((Math.abs(diferencia) / maxDiferencia) * 48, 48)
                      : 0;
                    const tipoDiferencia = diferencia > 0
                      ? "Peso a favor"
                      : diferencia < 0
                        ? "Faltante de peso"
                        : "Sin diferencia";

                    return (
                      <button
                        key={registro.id}
                        type="button"
                        aria-pressed={diferenciaSeleccionadaId === registro.id}
                        aria-label={`Recepción ${registro.numero_registro}, proveedor ${registro.proveedor_nombre || "sin proveedor"}, ${registro.numero_lotes} lotes, ${tipoDiferencia}: ${formatKilos(Math.abs(diferencia))} kilos`}
                        onClick={() => setDiferenciaSeleccionadaId((current) => current === registro.id ? null : registro.id)}
                        className="group relative flex h-full w-[4.5rem] shrink-0 flex-col items-center justify-end outline-none focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
                      >
                        <span className="pointer-events-none absolute bottom-16 left-1/2 z-10 hidden w-56 -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-left text-xs text-white shadow-lg group-hover:block group-focus-visible:block">
                          <span className="block font-semibold">
                            Recepción #{registro.numero_registro} · {registro.proveedor_nombre || "Sin proveedor"}
                          </span>
                          <span className="block">No. lotes: {registro.numero_lotes}</span>
                          <span className="block">Peso de campo: {formatKilos(registro.peso_kg)} kg</span>
                          <span className="block">Peso real: {formatKilos(registro.peso_real_kg)} kg</span>
                          <span className={`block font-semibold ${diferencia > 0 ? "text-emerald-300" : diferencia < 0 ? "text-red-300" : "text-slate-200"}`}>
                            {tipoDiferencia}: {diferencia > 0 ? "+" : diferencia < 0 ? "−" : ""}
                            {formatKilos(Math.abs(diferencia))} kg
                          </span>
                        </span>
                        <span className="relative mb-2 flex h-48 w-full items-center">
                          <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-slate-400" />
                          {diferencia !== 0 && (
                            <span
                              aria-hidden="true"
                              className={`absolute left-1/2 w-8 -translate-x-1/2 transition-colors ${
                                diferencia > 0
                                  ? "bottom-1/2 rounded-t-md bg-emerald-500 group-hover:bg-emerald-600"
                                  : "top-1/2 rounded-b-md bg-red-500 group-hover:bg-red-600"
                              }`}
                              style={{ height: `${altura}%` }}
                            />
                          )}
                        </span>
                        <span className="text-xs font-semibold text-slate-800">#{registro.numero_registro}</span>
                        <span className="whitespace-nowrap text-[10px] text-slate-500">
                          {displayDate(registro.fecha)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              {diferenciaSeleccionada && (
                <div role="status" className="mt-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    <p className="font-semibold text-slate-900">
                      Recepción #{diferenciaSeleccionada.numero_registro} · {diferenciaSeleccionada.proveedor_nombre || "Sin proveedor"}
                    </p>
                    <p className="text-slate-700">Fecha: {displayDate(diferenciaSeleccionada.fecha)}</p>
                    <p className="text-slate-700">No. lotes: {diferenciaSeleccionada.numero_lotes}</p>
                    <p className="text-slate-700">Peso de campo: {formatKilos(diferenciaSeleccionada.peso_kg)} kg</p>
                    <p className="text-slate-700">Peso real: {formatKilos(diferenciaSeleccionada.peso_real_kg)} kg</p>
                    <p className={`font-semibold ${diferenciaSeleccionada.diferencia_kg > 0 ? "text-emerald-800" : diferenciaSeleccionada.diferencia_kg < 0 ? "text-red-800" : "text-slate-700"}`}>
                      {diferenciaSeleccionada.diferencia_kg > 0
                        ? "Peso a favor"
                        : diferenciaSeleccionada.diferencia_kg < 0
                          ? "Faltante de peso"
                          : "Sin diferencia"}
                      : {diferenciaSeleccionada.diferencia_kg > 0 ? "+" : diferenciaSeleccionada.diferencia_kg < 0 ? "−" : ""}
                      {formatKilos(Math.abs(diferenciaSeleccionada.diferencia_kg))} kg
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDiferenciaSeleccionadaId(null)}
                    className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-white"
                  >
                    Cerrar
                  </button>
                </div>
              )}
              <p className="mt-3 text-xs text-slate-500">
                Cada recepción se identifica por su número de registro y proveedor; el número de lotes muestra la cantidad registrada.
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
