"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import { getEmployeeSession } from "@/lib/employeeSession";
import { EmployeeSession } from "@/lib/employeeSession";
import { getLotesCountByEstadoAction } from "@/components/actions/lotes.actions";
import { getInventarioFrutaKilosAction } from "@/components/actions/sorteo.actions";
import { getCurrentModuleAccessAction } from "@/components/actions/module-access.actions";
import { applicationModules, type ApplicationModuleKey } from "@/lib/moduleAccess";

const Icons = {
  tarima: "📦",
  kilo: "❄️",
  lote: "📊",
  movimiento: "🔄",
  inventario: "📈",
  usuario: "👤",
  clock: "⏰",
  checkmark: "✅",
  downloading: "⏳", 
};

export default function Home() {
  const [session, setSession] = useState<EmployeeSession | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [allowedModules, setAllowedModules] = useState<ApplicationModuleKey[]>([]);
  const [stats, setStats] = useState({
    kilosDisponibles: 0,
    kilosAlmacen: 0,
    kilosCuartoFrio: 0,
    kilosProduccion: 0,
    lotesPorDescargar: 0, 
    lotesDescargados: 0,  
  });
  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState("");

  useEffect(() => {
    const loadSession = () => {
      const current = getEmployeeSession();
      setSession(current);
      setSessionReady(true);
    };

    loadSession();

    const handleSessionChange = () => {
      loadSession();
    };

    window.addEventListener("employeeSessionChanged", handleSessionChange);
    window.addEventListener("storage", handleSessionChange);
    return () => {
      window.removeEventListener("employeeSessionChanged", handleSessionChange);
      window.removeEventListener("storage", handleSessionChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getCurrentModuleAccessAction()
      .then((modules) => {
        if (active) setAllowedModules(modules);
      })
      .catch((error: unknown) => {
        if (active) {
          console.error("No se pudieron cargar los módulos autorizados del inicio:", error);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const loadStats = async () => {
      if (!session) {
        setLoading(false);
        return;
      }
      if (Number(session.nivel_jerarquia) === 4) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadingError("");
      const errors: string[] = [];
      let kilosAlmacen = 0;
      let kilosCuartoFrio = 0;
      let kilosProduccion = 0;
      try {
        const inventarioFruta = await getInventarioFrutaKilosAction();
        kilosAlmacen = inventarioFruta.almacen;
        kilosCuartoFrio = inventarioFruta.cuartoFrio;
        kilosProduccion = inventarioFruta.produccion;
      } catch (error) {
        console.error("Error loading fruit inventory totals:", error);
        errors.push(error instanceof Error ? error.message : "No se pudieron cargar los kilos de fruta.");
      }

      let lotesPorDescargar = 0;
      let lotesDescargados = 0;
      try {
        const conteoLotes = await getLotesCountByEstadoAction();
        lotesPorDescargar = conteoLotes.porDescargar;
        lotesDescargados = conteoLotes.descargados;
      } catch (error) {
        console.error("Error loading lot counts:", error);
        errors.push("No se pudo cargar el conteo de lotes.");
      }

      if (!active) return;
      setStats({
        kilosDisponibles: kilosAlmacen + kilosCuartoFrio,
        kilosAlmacen,
        kilosCuartoFrio,
        kilosProduccion,
        lotesPorDescargar,
        lotesDescargados,
      });
      setLoadingError(errors.join(" "));
      setLoading(false);
    };

    void loadStats();
    return () => {
      active = false;
    };
  }, [session]);

  const isConsumptionOnly = Number(session?.nivel_jerarquia) === 4;

  if (!sessionReady) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center px-4">
        <p className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 shadow-sm">
          Cargando inicio...
        </p>
      </main>
    );
  }

  if (isConsumptionOnly) {
    return (
      <main className="min-h-screen bg-linear-to-br from-emerald-50/70 via-slate-50 to-amber-50/60 px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto max-w-4xl space-y-6">
          <section className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-9">
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">M. López · Inicio</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Hola, {session?.nombre || session?.numero_empleado || "Usuario"} 👋
            </h1>
            <p className="mt-2 text-slate-600">Desde aquí puedes registrar el material que utilizó tu área.</p>
          </section>
          <Link
            href="/inventario"
            className="group flex items-center gap-5 rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-8"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-3xl" aria-hidden="true">📝</span>
            <span className="flex-1">
              <span className="block text-lg font-bold text-slate-900">Registrar consumo</span>
              <span className="mt-1 block text-sm text-slate-600">Captura el material y la cantidad utilizada.</span>
            </span>
            <span className="text-xl font-semibold text-emerald-800 transition group-hover:translate-x-1" aria-hidden="true">→</span>
          </Link>
        </div>
      </main>
    );
  }

  const quickLinks = [
    { href: "/sorteo", label: "Sorteo", description: "Registra tarimas y lotes de fruta.", icon: "🎯", color: "green" },
    { href: "/cuarto-frio", label: "Almacén y cuarto frío", description: "Consulta ubicaciones y registra traslados.", icon: "❄️", color: "gold" },
    { href: "/produccion", label: "Producción", description: "Consulta las tarimas enviadas desde cuarto frío.", icon: "⚙️", color: "green" },
    { href: "/mermas", label: "Mermas", description: "Registra en almacén el lote, categoría y peso recibido.", icon: "♻️", color: "gold" },
    { href: "/embarques", label: "Embarques", description: "Registra palets, 126 cajas por palet y lotes.", icon: "🚚", color: "green" },
    { href: "/despulpado", label: "Despulpado", description: "Captura y consulta los pesajes del proceso.", icon: "🧑‍🍳", color: "gold" },
    { href: "/merma-recepcion", label: "Merma de recepción", description: "Consulta la merma calculada al 5% por recepción.", icon: "📊", color: "green" },
    { href: "/inventario", label: "Materiales y compras", description: "Consulta existencias y registra consumos.", icon: "📝", color: "green" },
    { href: "/lotes", label: "Lotes", description: "Consulta lotes y su estado de descarga.", icon: "📋", color: "green" },
    { href: "/movimientos", label: "Movimientos", description: "Consulta y registra entradas y salidas.", icon: "🔄", color: "gold" },
    { href: "/tarimas", label: "Tarimas", description: "Administra tarimas de almacén.", icon: "📦", color: "green" },
    { href: "/cortes", label: "Cortes", description: "Consulta registros de corte y recepción.", icon: "🌿", color: "gold" },
    { href: "/reportes", label: "Reportes", description: "Consulta reportes del almacén.", icon: "📈", color: "gold" },
    { href: "/settings/usuarios", label: "Usuarios y permisos", description: "Administra usuarios del sistema.", icon: "👥", color: "green" },
  ];

  const colorClasses: Record<string, string> = {
    green: "from-emerald-700 to-green-800 hover:shadow-emerald-700/30",
    gold: "from-amber-500 to-yellow-600 hover:shadow-amber-500/30",
  };

  return (
    <main className="min-h-screen bg-linear-to-br from-emerald-50/70 via-slate-50 to-amber-50/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
        {loadingError ? (
          <p role="alert" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {loadingError} Los indicadores pueden estar incompletos; intenta recargar la página.
          </p>
        ) : null}
        
        {/* Bienvenida */}
        <div className="mb-6 sm:mb-8">
          <div className="bg-white rounded-2xl shadow-lg p-5 sm:p-8 border border-emerald-100">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight break-words">
                  Hola, {session?.nombre || session?.numero_empleado || "Usuario"} 👋
                </h1>
                <p className="text-slate-600 mt-1 sm:mt-2 text-base sm:text-lg">
                  Bienvenido a M. López
                </p>
              </div>
              <Image
                src="/logo-mlopez.png"
                alt="Logotipo de M. López"
                width={88}
                height={88}
                className="hidden h-20 w-20 rounded-2xl object-contain opacity-90 md:block"
              />
            </div>

            {/* Información de usuario responsiva (Adaptada a 3 columnas) */}
            {session && (
              <div className="mt-5 sm:mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <div className="bg-emerald-50/60 rounded-xl p-3 border border-emerald-100">
                  <p className="text-xs text-slate-500 uppercase tracking-wide font-medium">Rol</p>
                  <p className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 truncate">{session.rol || "N/A"}</p>
                </div>
                <div className="bg-emerald-50/60 rounded-xl p-3 border border-emerald-100">
                  <p className="text-xs text-slate-500 uppercase tracking-wide font-medium">Número de Empleado</p>
                  <p className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">{session.numero_empleado}</p>
                </div>
                <div className="bg-amber-50/70 rounded-xl p-3 border border-amber-100">
                  <p className="text-xs text-slate-500 uppercase tracking-wide font-medium">Estado</p>
                  <p className="text-lg sm:text-xl font-bold text-emerald-700 flex items-center gap-2 mt-0.5">
                    {Icons.checkmark} Activo
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* KPIs Grid Adaptable (1 col en móvil, 2 en tablet, 4 en PC) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-8 sm:mb-10">
          {[
            { icon: Icons.kilo, label: "Kilos Disponibles (Almacén + Cuarto Frío)", value: loading ? "..." : `${stats.kilosDisponibles.toLocaleString("es-MX", { maximumFractionDigits: 3 })} Kg`, color: "green" },
            { icon: Icons.tarima, label: "Kilos en Almacén", value: loading ? "..." : `${stats.kilosAlmacen.toLocaleString("es-MX", { maximumFractionDigits: 3 })} Kg`, color: "gold" },
            { icon: Icons.inventario, label: "Kilos enviados a Producción", value: loading ? "..." : `${stats.kilosProduccion.toLocaleString("es-MX", { maximumFractionDigits: 3 })} Kg`, color: "gold" },
          ].map((stat, idx) => (
            <div key={idx} className="bg-white rounded-2xl shadow-sm p-5 sm:p-6 border border-emerald-100 hover:shadow-md transition-all duration-200">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-slate-500 text-xs sm:text-sm font-medium truncate">{stat.label}</p>
                  <p className={`text-2xl sm:text-3xl lg:text-4xl font-bold mt-1 tracking-tight truncate ${
                    stat.color === "gold" ? "text-amber-600" : "text-emerald-700"
                  }`}>
                    {stat.value}
                  </p>
                </div>
                <div className="text-4xl sm:text-5xl opacity-25 shrink-0 select-none">{stat.icon}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Acciones Rápidas (Grid auto-adaptable con control de desborde de texto) */}
        <div className="mb-8 sm:mb-10">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-4 sm:mb-6">Acceso rápido a los módulos</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {quickLinks
              .filter((link) =>
                applicationModules.some((module) =>
                  module.href === link.href && allowedModules.includes(module.key)
                )
              )
              .map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`group flex min-h-28 items-center bg-linear-to-r ${colorClasses[link.color]} text-white rounded-xl p-4 sm:p-5 shadow-md hover:shadow-xl transition-all duration-200 transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer`}
                >
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <span className="text-3xl sm:text-4xl shrink-0 select-none">{link.icon}</span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-base sm:text-lg tracking-wide group-hover:translate-x-0.5 transition-transform duration-200">
                        {link.label}
                      </span>
                      <span className="mt-1 block text-sm leading-5 text-white/85">
                        {link.description}
                      </span>
                    </span>
                  </div>
                </Link>
              ))}
          </div>
        </div>

        {/* Información del sistema (Colapsa a 1 columna en móvil de manera limpia) */}
        <div className="bg-white rounded-2xl shadow-sm p-5 sm:p-6 border border-emerald-100">
          <div className="mb-4 flex items-center gap-3">
            <Image
              src="/logo-mlopez.png"
              alt="Logotipo de M. López"
              width={48}
              height={48}
              className="h-12 w-12 rounded-xl object-contain"
            />
            <div>
              <h2 className="text-lg font-bold text-emerald-900 sm:text-xl">Información del Sistema</h2>
              <p className="text-xs font-medium text-amber-700">M. López · Gestión de almacén</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 text-xs sm:text-sm">
            <div className="border-b sm:border-b-0 sm:border-r border-slate-100 pb-3 sm:pb-0 sm:pr-4">
              <p className="text-slate-400 font-medium mb-1">Última Sesión</p>
              <p className="text-slate-800 font-semibold truncate">
                {session?.loggedAt ? new Date(session.loggedAt).toLocaleString("es-MX") : "N/A"}
              </p>
            </div>
            <div className="border-b sm:border-b-0 sm:border-r border-slate-100 pb-3 sm:pb-0 sm:pr-4">
              <p className="text-slate-400 font-medium mb-1">Módulos Disponibles</p>
              <p className="text-slate-800 font-semibold">
                {quickLinks.filter((link) =>
                  applicationModules.some((module) =>
                    module.href === link.href && allowedModules.includes(module.key)
                  )
                ).length} accesos rápidos
              </p>
            </div>
            <div>
              <p className="text-slate-400 font-medium mb-1">Estado</p>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse shrink-0"></div>
                <p className="text-slate-800 font-semibold">En línea</p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </main>
  );
}