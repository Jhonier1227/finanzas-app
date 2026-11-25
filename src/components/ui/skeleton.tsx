"use client";

import { cn } from "@/lib/utils";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "circular" | "rectangular" | "card" | "table-row" | "kpi" | "chart";
  lines?: number;
  animation?: "pulse" | "wave" | "none";
}

/**
 * Skeleton loaders reutilizables para estados de carga
 * Variants predefinidos para casos comunes de la app
 */
export function Skeleton({
  className,
  variant = "text",
  lines = 1,
  animation = "pulse",
  style,
  ...props
}: SkeletonProps) {
  const baseStyles: React.CSSProperties = {
    backgroundColor: "hsl(var(--muted))",
    borderRadius: "var(--radius-lg)",
    ...style,
  };

  const animationClass = animation === "pulse" ? "animate-pulse" :
                        animation === "wave" ? "animate-wave" : "";

  // Variantes predefinidas
  switch (variant) {
    case "circular": {
      const size = (style?.width as string) || (style?.height as string) || "3rem";
      return (
        <div
          className={cn("relative overflow-hidden rounded-full", animationClass, className)}
          style={{
            ...baseStyles,
            width: size,
            height: size,
            borderRadius: "50%",
          }}
          {...props}
        />
      );
    }

    case "rectangular": {
      return (
        <div
          className={cn("relative overflow-hidden", animationClass, className)}
          style={{
            ...baseStyles,
            borderRadius: "var(--radius-xl)",
          }}
          {...props}
        />
      );
    }

    case "card": {
      return (
        <div className={cn("p-4 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl", animationClass, className)} {...props}>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <Skeleton variant="rectangular" className="h-5 w-24" />
              <Skeleton variant="circular" className="h-10 w-10" />
            </div>
            <Skeleton variant="text" className="h-8 w-3/4" />
            <Skeleton variant="text" lines={2} className="h-10 w-full" />
            <div className="flex gap-2 mt-4">
              <Skeleton variant="rectangular" className="h-8 w-20 flex-1" />
              <Skeleton variant="rectangular" className="h-8 w-20 flex-1" />
            </div>
          </div>
        </div>
      );
    }

    case "kpi": {
      return (
        <div className={cn("p-4 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl card-interactive", animationClass, className)} {...props}>
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton variant="text" className="h-3 w-24" />
              <Skeleton variant="text" className="h-6 w-32" />
            </div>
            <Skeleton variant="circular" className="h-10 w-10 shrink-0" />
          </div>
        </div>
      );
    }

    case "chart": {
      const height = (style?.height as string) || "200px";
      // Heights deterministas para evitar Math.random() impuro en render
      const barHeights = [35, 52, 28, 65, 41, 78, 33, 58, 47, 71, 39, 62];
      return (
        <div
          className={cn("rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4", animationClass, className)}
          style={{ ...baseStyles, height, borderRadius: "var(--radius-xl)" }}
          {...props}
        >
          <div className="flex items-center justify-between mb-4">
            <Skeleton variant="text" className="h-4 w-32" />
            <Skeleton variant="rectangular" className="h-6 w-20" />
          </div>
          <div className="h-full" style={{ minHeight: "calc(" + height + " - 4rem)" }}>
            <div className="flex items-end justify-center gap-2 h-full p-2">
              {barHeights.map((h, i) => (
                <Skeleton
                  key={i}
                  variant="rectangular"
                  className="flex-1 rounded-t"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      );
    }

    case "table-row": {
      return (
        <tr className={cn("border-b border-zinc-100 last:border-0 dark:border-zinc-700", animationClass, className)} {...props}>
          <td className="py-3 px-4"><Skeleton variant="text" className="h-4 w-12" /></td>
          <td className="py-3 px-4"><Skeleton variant="text" className="h-4 w-32" /></td>
          <td className="py-3 px-4"><Skeleton variant="text" className="h-4 w-16" /></td>
          <td className="py-3 px-4"><Skeleton variant="rectangular" className="h-5 w-20" /></td>
          <td className="py-3 px-4"><Skeleton variant="text" className="h-4 w-16" /></td>
          <td className="py-3 px-4"><Skeleton variant="rectangular" className="h-6 w-20" /></td>
        </tr>
      );
    }

    case "text":
    default: {
      if (lines > 1) {
        return (
          <div className={cn("space-y-2", animationClass, className)} style={baseStyles} {...props}>
            {Array.from({ length: lines }).map((_, i) => (
              <div
                key={i}
                className="h-4 rounded"
                style={{
                  width: i === lines - 1 ? "70%" : "100%",
                  backgroundColor: "hsl(var(--muted))",
                }}
              />
            ))}
          </div>
        );
      }

      return (
        <div
          className={cn("relative overflow-hidden rounded", animationClass, className)}
          style={baseStyles}
          {...props}
        />
      );
    }
  }
}

/**
 * Skeleton específico para el Dashboard (4 KPI cards + 2 gráficos)
 */
export function DashboardSkeleton() {
  return (
    <div className="animate-fade-in space-y-6" role="status" aria-label="Cargando dashboard">
      {/* Header + Year selector */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton variant="circular" className="h-10 w-10" />
            <div className="space-y-1">
              <Skeleton variant="text" className="h-5 w-32" />
              <Skeleton variant="text" className="h-4 w-24" />
            </div>
          </div>
          <Skeleton variant="rectangular" className="h-10 w-32" />
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton variant="kpi" />
          <Skeleton variant="kpi" />
          <Skeleton variant="kpi" />
          <Skeleton variant="kpi" />
        </div>

        {/* Highlights cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton variant="rectangular" className="h-24 p-4 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl" />
          <Skeleton variant="rectangular" className="h-24 p-4 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl" />
        </div>
      </div>

      {/* Charts */}
      <div className="space-y-6">
        <Skeleton variant="chart" style={{ height: "320px" }} />
        <Skeleton variant="chart" style={{ height: "280px" }} />
      </div>
    </div>
  );
}

/**
 * Skeleton para lista de gastos (ExpenseList)
 */
export function ExpenseListSkeleton({ rows = 5 }: { rows?: number } = {}) {
  return (
    <div className="animate-fade-in space-y-4" role="status" aria-label="Cargando gastos">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Skeleton variant="circular" className="h-10 w-10" />
          <div className="space-y-1">
            <Skeleton variant="text" className="h-5 w-28" />
            <Skeleton variant="text" className="h-3 w-40" />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Skeleton variant="rectangular" className="h-10 w-64" />
          <Skeleton variant="rectangular" className="h-10 w-32" />
          <Skeleton variant="rectangular" className="h-10 w-28" />
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Skeleton variant="rectangular" className="h-16 p-4 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl" />
        <Skeleton variant="rectangular" className="h-16 p-4 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl" />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-700">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50">
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-16" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-20" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-16" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-12" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-16" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-14" /></th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, i) => (
              <Skeleton key={i} variant="table-row" />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Skeleton para Historial (gráfico + tabla anual)
 */
export function HistorialSkeleton() {
  return (
    <div className="animate-fade-in space-y-6" role="status" aria-label="Cargando historial">
      {/* Header + Year selector */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton variant="circular" className="h-10 w-10" />
            <div className="space-y-1">
              <Skeleton variant="text" className="h-5 w-32" />
              <Skeleton variant="text" className="h-3 w-24" />
            </div>
          </div>
          <Skeleton variant="rectangular" className="h-10 w-28" />
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton variant="kpi" />
          <Skeleton variant="kpi" />
          <Skeleton variant="kpi" />
          <Skeleton variant="kpi" />
        </div>

        {/* Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton variant="rectangular" className="h-24 p-4 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl" />
          <Skeleton variant="rectangular" className="h-24 p-4 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-xl" />
        </div>
      </div>

      {/* Chart */}
      <Skeleton variant="chart" style={{ height: "320px" }} />

      {/* Annual table */}
      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-700">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50">
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-10" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-16" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-16" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-16" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-12" /></th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 12 }).map((_, i) => (
              <Skeleton key={i} variant="table-row" />
            ))}
            <Skeleton variant="table-row" className="font-semibold bg-zinc-50 dark:bg-zinc-800/50" />
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Skeleton para Vivienda (valor + pagos)
 */
export function ViviendaSkeleton() {
  return (
    <div className="animate-fade-in space-y-6" role="status" aria-label="Cargando vivienda">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Skeleton variant="circular" className="h-10 w-10" />
          <div className="space-y-1">
            <Skeleton variant="text" className="h-5 w-20" />
            <Skeleton variant="text" className="h-3 w-32" />
          </div>
        </div>
        <Skeleton variant="rectangular" className="h-10 w-40" />
      </div>

      {/* Property value form */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white p-4 dark:bg-zinc-900">
        <Skeleton variant="text" className="h-4 w-32 mb-4" />
        <div className="flex items-end gap-2">
          <Skeleton variant="rectangular" className="h-10 w-full max-w-xs" />
          <Skeleton variant="rectangular" className="h-10 w-24" />
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Skeleton variant="kpi" />
        <Skeleton variant="kpi" />
        <Skeleton variant="kpi" />
      </div>

      {/* Progress bar */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white p-4 dark:bg-zinc-900">
        <Skeleton variant="text" className="h-4 w-24 mb-2" />
        <Skeleton variant="rectangular" className="h-6 w-full rounded-full" />
      </div>

      {/* Payments table */}
      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-700">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50">
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-10" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-16" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-20" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-12" /></th>
              <th className="py-3 px-4"><Skeleton variant="text" className="h-4 w-14" /></th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} variant="table-row" />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}