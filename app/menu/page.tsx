"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCurrentModuleAccessAction } from "@/components/actions/module-access.actions";
import { applicationModules, type ApplicationModuleKey } from "@/lib/moduleAccess";

const modules = applicationModules.filter(
  (module) => module.key !== "menu" && !("adminOnly" in module && module.adminOnly)
);

export default function MenuPage() {
  const [allowedModules, setAllowedModules] = useState<ApplicationModuleKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getCurrentModuleAccessAction()
      .then((allowed) => {
        if (active) setAllowedModules(allowed);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los módulos.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const visibleModules = modules.filter((module) => allowedModules.includes(module.key));

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">
            M. López
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Menú de módulos
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Selecciona una sección. La navegación permanece disponible desde el
            menú lateral o el botón de menú en el teléfono.
          </p>
        </div>

        {error ? (
          <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            No se pudieron validar los módulos autorizados. {error}
          </p>
        ) : loading ? (
          <p role="status" className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500">
            Cargando módulos autorizados...
          </p>
        ) : visibleModules.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
            No tienes módulos asignados. Contacta a Dirección para solicitar acceso.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleModules.map((module) => (
            <Link
              key={module.key}
              href={module.href}
              className="group flex min-h-32 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-2xl transition group-hover:bg-emerald-100">
                {module.icon}
              </span>
              <span>
                <span className="block font-semibold text-slate-900">
                  {module.label}
                </span>
                <span className="mt-1 block text-sm text-slate-500">
                  {module.description}
                </span>
              </span>
            </Link>
          ))}
          </div>
        )}
      </div>
    </main>
  );
}