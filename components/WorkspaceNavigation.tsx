"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { clearEmployeeSessionAction } from "@/components/actions/auth.actions";
import { getCurrentModuleAccessAction } from "@/components/actions/module-access.actions";
import {
  removeInventoryPushSubscriptionAction,
  saveInventoryPushSubscriptionAction,
} from "@/components/actions/inventario-materiales.actions";
import {
  clearEmployeeSession,
  EMPLOYEE_SESSION_DURATION_MS,
  getEmployeeSession,
  type EmployeeSession,
} from "@/lib/employeeSession";
import { applicationModules, type ApplicationModuleKey } from "@/lib/moduleAccess";

function isActivePath(pathname: string, href: string) {
  if (href === "/settings") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function WorkspaceNavigation({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isStandalonePage = pathname === "/" || pathname === "/login";
  const [session, setSession] = useState<EmployeeSession | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [moduleAccessState, setModuleAccessState] = useState<{
    employeeNumber: string;
    pathname: string;
    modules: ApplicationModuleKey[];
    error: string;
  } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    const updateSession = () => {
      setSession(getEmployeeSession());
      setSessionChecked(true);
    };

    Promise.resolve().then(updateSession);
    window.addEventListener("employeeSessionChanged", updateSession);
    window.addEventListener("storage", updateSession);

    return () => {
      window.removeEventListener("employeeSessionChanged", updateSession);
      window.removeEventListener("storage", updateSession);
    };
  }, []);

  useEffect(() => {
    if (!session || isStandalonePage) return;
    let active = true;
    getCurrentModuleAccessAction()
      .then((modules) => {
        if (active) {
          setModuleAccessState({
            employeeNumber: session.numero_empleado,
            pathname,
            modules,
            error: "",
          });
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("No se pudieron cargar los módulos autorizados:", error);
        setModuleAccessState({
          employeeNumber: session.numero_empleado,
          pathname,
          modules: [],
          error: error instanceof Error ? error.message : "No se pudieron validar tus módulos autorizados.",
        });
      });

    return () => {
      active = false;
    };
  }, [isStandalonePage, pathname, session]);

  const hasCurrentModuleAccess =
    moduleAccessState?.employeeNumber === session?.numero_empleado &&
    moduleAccessState?.pathname === pathname;
  const allowedModules = useMemo(
    () => hasCurrentModuleAccess && moduleAccessState ? moduleAccessState.modules : [],
    [hasCurrentModuleAccess, moduleAccessState]
  );
  const moduleAccessLoading = Boolean(session && !hasCurrentModuleAccess);
  const moduleAccessError = hasCurrentModuleAccess && moduleAccessState ? moduleAccessState.error : "";

  useEffect(() => {
    if (
      !session ||
      Number(session.nivel_jerarquia) > 2 ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }

    let active = true;
    const refreshPushSession = async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (active && subscription) {
          await saveInventoryPushSubscriptionAction(subscription.toJSON());
        }
      } catch (error: unknown) {
        if (active) {
          console.error("No se pudo renovar la suscripción push del administrador:", error);
        }
      }
    };

    void refreshPushSession();
    const refreshTimer = window.setInterval(() => {
      void refreshPushSession();
    }, 60 * 60 * 1000);

    return () => {
      active = false;
      window.clearInterval(refreshTimer);
    };
  }, [session]);

  useEffect(() => {
    if (!session) return;

    const expiresAt = Date.parse(session.loggedAt) + EMPLOYEE_SESSION_DURATION_MS;
    let timeout: number | undefined;
    let expired = false;

    const expireSession = async () => {
      if (expired) return;
      expired = true;
      clearEmployeeSession();
      setSession(null);
      router.replace("/");
      try {
        await clearEmployeeSessionAction();
      } catch (error: unknown) {
        console.error("No se pudo limpiar la sesión vencida del servidor:", error);
      }
    };

    const checkExpiration = () => {
      const remaining = expiresAt - Date.now();
      if (!Number.isFinite(expiresAt) || remaining <= 0) {
        void expireSession();
      } else {
        timeout = window.setTimeout(checkExpiration, remaining);
      }
    };

    const checkOnReturn = () => {
      if (document.visibilityState === "visible") {
        checkExpiration();
      }
    };

    checkExpiration();
    document.addEventListener("visibilitychange", checkOnReturn);
    return () => {
      if (timeout !== undefined) {
        window.clearTimeout(timeout);
      }
      document.removeEventListener("visibilitychange", checkOnReturn);
    };
  }, [router, session]);

  useEffect(() => {
    if (!isStandalonePage && sessionChecked && !session) {
      router.replace("/");
    }
  }, [isStandalonePage, router, session, sessionChecked]);

  const userLevel = Number(session?.nivel_jerarquia ?? 3);
  const requiredModule = [...applicationModules]
    .sort((first, second) => second.href.length - first.href.length)
    .find((module) => isActivePath(pathname, module.href));
  const routeAllowed = !requiredModule || allowedModules.includes(requiredModule.key);
  const firstAllowedModule = applicationModules.find((module) => allowedModules.includes(module.key));

  useEffect(() => {
    if (
      sessionChecked &&
      session &&
      !moduleAccessLoading &&
      !moduleAccessError &&
      allowedModules.length > 0 &&
      requiredModule &&
      !routeAllowed
    ) {
      router.replace(firstAllowedModule?.href || "/dashboard");
    }
  }, [
    allowedModules,
    firstAllowedModule,
    moduleAccessError,
    moduleAccessLoading,
    requiredModule,
    routeAllowed,
    router,
    session,
    sessionChecked,
  ]);

  if (isStandalonePage && !(sessionChecked && session && userLevel === 4 && pathname === "/")) {
    return children;
  }

  if (!sessionChecked || !session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <p className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 shadow-sm">
          {sessionChecked ? "Redirigiendo al inicio de sesión..." : "Verificando sesión..."}
        </p>
      </main>
    );
  }

  if (moduleAccessLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <p className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 shadow-sm">
          Verificando módulos autorizados...
        </p>
      </main>
    );
  }

  if (moduleAccessError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <p role="alert" className="max-w-lg rounded-2xl border border-rose-200 bg-white px-5 py-4 text-sm text-rose-700 shadow-sm">
          No se pudo comprobar el acceso a tus módulos. Actualiza la página o contacta a Dirección. {moduleAccessError}
        </p>
      </main>
    );
  }

  if (requiredModule && !routeAllowed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <p className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 shadow-sm">
          {allowedModules.length > 0
            ? "Redirigiendo a un módulo autorizado..."
            : "No tienes módulos asignados. Contacta a Dirección para solicitar acceso."}
        </p>
      </main>
    );
  }

  const visibleItems = applicationModules.filter((item) => allowedModules.includes(item.key));

  const handleLogout = async () => {
    setLogoutError("");
    try {
      if (
        Number(session?.nivel_jerarquia) <= 2 &&
        "serviceWorker" in navigator &&
        "PushManager" in window
      ) {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await removeInventoryPushSubscriptionAction(subscription.endpoint);
          await subscription.unsubscribe();
        }
      }
      await clearEmployeeSessionAction();
      clearEmployeeSession();
      setSession(null);
      setMobileMenuOpen(false);
      router.replace("/");
    } catch (error: unknown) {
      console.error("No se pudo cerrar la sesión del servidor:", error);
      setLogoutError("No se pudo cerrar la sesión. Revisa tu conexión e inténtalo otra vez.");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50/50 via-slate-50 to-amber-50/30 lg:flex">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Cerrar menú"
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        id="workspace-navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:max-w-none lg:translate-x-0 lg:shadow-none ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5">
          <Link
            href={firstAllowedModule?.href || "/dashboard"}
            className="flex min-w-0 items-center gap-3"
            onClick={() => setMobileMenuOpen(false)}
          >
            <Image
              src="/logo-mlopez.png"
              alt="Logotipo de M. López"
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-xl object-contain"
            />
            <span className="min-w-0">
              <span className="block truncate font-bold text-slate-900">
                M. López
              </span>
              <span className="block text-xs text-slate-500">
                Menú principal
              </span>
            </span>
          </Link>
          <button
            type="button"
            aria-label="Cerrar menú"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <nav
          aria-label="Navegación principal"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-5"
        >
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Módulos
          </p>
          {visibleItems.map((item) => {
            const active = isActivePath(pathname, item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                  active
                    ? "bg-emerald-50 text-emerald-800"
                    : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-900"
                }`}
              >
                <span className="w-6 text-center text-base" aria-hidden="true">
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          {logoutError ? (
            <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {logoutError}
            </p>
          ) : null}
          <div className="mb-3 rounded-xl bg-slate-50 px-3 py-3">
            <p className="truncate text-sm font-semibold text-slate-800">
              {session?.nombre || session?.numero_empleado || "Usuario"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {session?.rol || "Sesión de almacén"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
          >
            <span className="w-6 text-center" aria-hidden="true">
              ↪
            </span>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            aria-controls="workspace-navigation"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-lg text-slate-700 hover:bg-slate-50"
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>
          <Image
            src="/logo-mlopez.png"
            alt="Logotipo de M. López"
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 rounded-lg object-contain"
          />
          <span className="truncate font-semibold text-slate-800">
            {applicationModules.find((item) => isActivePath(pathname, item.href))
              ?.label || "M. López"}
          </span>
        </header>
        {children}
      </div>
    </div>
  );
}
