export const applicationModules = [
  { key: "dashboard", href: "/dashboard", label: "Inicio", icon: "🏠", minLevel: 4, description: "Resumen del almacén" },
  { key: "menu", href: "/menu", label: "Menú de módulos", icon: "☷", minLevel: 3, description: "Acceso a las secciones disponibles" },
  { key: "lotes", href: "/lotes", label: "Lotes", icon: "📋", minLevel: 3, description: "Consulta y registra lotes" },
  { key: "movimientos", href: "/movimientos", label: "Movimientos", icon: "🔄", minLevel: 3, description: "Entradas y salidas" },
  { key: "inventario", href: "/inventario", label: "Materiales y compras", icon: "🧰", minLevel: 4, description: "Existencias y recepciones por área" },
  { key: "cortes", href: "/cortes", label: "Cortes", icon: "🌿", minLevel: 3, description: "Registro de placas, productores, peso y lote" },
  { key: "merma-recepcion", href: "/merma-recepcion", label: "Merma de recepción", icon: "📊", minLevel: 3, description: "Consulta la merma calculada por recepción" },
  { key: "mermas", href: "/mermas", label: "Mermas", icon: "♻️", minLevel: 3, description: "Pesa en almacén las jabas recibidas" },
  { key: "embarques", href: "/embarques", label: "Embarques", icon: "🚚", minLevel: 3, description: "Registra palets, cajas y lotes enviados" },
  { key: "tarimas", href: "/tarimas", label: "Tarimas", icon: "📦", minLevel: 3, description: "Administra tarimas" },
  { key: "cuarto-frio", href: "/cuarto-frio", label: "Cuarto frío", icon: "❄️", minLevel: 3, description: "Controla las jabas y salidas por antigüedad" },
  { key: "calidad", href: "/calidad/muestreo", label: "Calidad", icon: "✅", minLevel: 3, description: "Registro de muestreos" },
  { key: "sorteo", href: "/sorteo", label: "Sorteo", icon: "🎯", minLevel: 3, description: "Consulta el módulo de sorteo" },
  { key: "cuentas", href: "/cuentas", label: "Cuentas", icon: "🧾", minLevel: 3, description: "Consulta cuentas" },
  { key: "profile", href: "/profile", label: "Mi perfil", icon: "👤", minLevel: 3, description: "Consulta tu perfil" },
  { key: "reportes", href: "/reportes", label: "Reportes", icon: "📊", minLevel: 2, description: "Consulta reportes" },
  { key: "produccion", href: "/produccion", label: "Producción", icon: "⚙️", minLevel: 3, description: "Consulta las tarimas que salen del cuarto frío" },
  { key: "despulpado", href: "/despulpado", label: "Despulpado", icon: "🧑‍🍳", minLevel: 1, description: "Consulta y captura pesajes del despulpado" },
  { key: "settings", href: "/settings", label: "Configuración", icon: "🛠️", minLevel: 1, description: "Configuración del sistema", adminOnly: true },
  { key: "usuarios", href: "/settings/usuarios", label: "Usuarios y permisos", icon: "👥", minLevel: 1, description: "Administración de usuarios", adminOnly: true },
] as const;

export type ApplicationModule = (typeof applicationModules)[number];
export type ApplicationModuleKey = ApplicationModule["key"];

export const assignableModules = applicationModules.filter(
  (module) => !("adminOnly" in module && module.adminOnly)
);

export const assignableModuleKeys = new Set(
  assignableModules.map((module) => module.key)
);

export function getDefaultModuleAccess(level: number): ApplicationModuleKey[] {
  return applicationModules
    .filter((module) => level <= module.minLevel)
    .map((module) => module.key);
}
