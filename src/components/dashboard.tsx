"use client";

import { useMemo, useState } from "react";
import { useFinanceStore } from "@/store/finance-store";
import { type ExpenseCategory } from "@/types";
import { formatCurrency, formatCompactNumber } from "@/lib/utils";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LabelList,
} from "recharts";
import {
  Wallet,
  TrendingDown,
  CalendarClock,
  PiggyBank,
  ArrowUpRight,
  ArrowDownRight,
  BarChart2,
  PieChart as PieChartIcon,
} from "lucide-react";
import { CATEGORY_COLORS } from "@/lib/charts";
import { DashboardSkeleton } from "@/components/ui/skeleton";

const RADIAN = Math.PI / 180;

// ============================================
// KPI Card Component - Rediseñado con design tokens
// ============================================

interface KPICardProps {
  /** Ícono principal */
  icon: React.ReactNode;
  /** Etiqueta/label */
  label: string;
  /** Valor principal formateado */
  value: string;
  /** Color del ícono (semántico) */
  iconVariant?: "success" | "warning" | "error" | "info" | "primary";
  /** Color del valor */
  valueColor?: "default" | "success" | "warning" | "error" | "info" | "primary";
  /** Tendencia/delta opcional */
  trend?: {
    label: string;
    value: string;
    positive: boolean;
  };
  /** Sub-valores adicionales (grid 2 cols) */
  subValues?: Array<{
    label: string;
    value: string;
    color?: "default" | "success" | "warning" | "error" | "info";
  }>;
  /** Clases adicionales */
  className?: string;
  /** Animación de entrada escalonada */
  staggerIndex?: number;
}

function KPICard({
  icon,
  label,
  value,
  iconVariant = "primary",
  valueColor = "default",
  trend,
  subValues,
  className,
  staggerIndex = 0,
}: KPICardProps) {
  const iconBgMap = {
    success: "bg-emerald-100 dark:bg-emerald-900/30",
    warning: "bg-amber-100 dark:bg-amber-900/30",
    error: "bg-red-100 dark:bg-red-900/30",
    info: "bg-blue-100 dark:bg-blue-900/30",
    primary: "bg-emerald-100 dark:bg-emerald-900/30",
  };

  const iconColorMap = {
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
    error: "text-red-600 dark:text-red-400",
    info: "text-blue-600 dark:text-blue-400",
    primary: "text-emerald-600 dark:text-emerald-400",
  };

  const valueColorMap = {
    default: "text-zinc-900 dark:text-zinc-100",
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
    error: "text-red-600 dark:text-red-400",
    info: "text-blue-600 dark:text-blue-400",
    primary: "text-zinc-900 dark:text-zinc-100",
  };

  const TrendIcon = trend?.positive ? ArrowUpRight : ArrowDownRight;
  const trendColor = trend?.positive ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400";

  const staggerClasses = ["stagger-1", "stagger-2", "stagger-3", "stagger-4", "stagger-5"];
  const staggerClass = staggerClasses[staggerIndex] || "";

  return (
    <div className={`animate-slide-up card-interactive rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900 transition-smooth ${staggerClass} ${className || ""}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">{label}</p>
          <p className={`text-2xl font-bold mt-1 truncate ${valueColorMap[valueColor]}`}>
            {value}
          </p>

          {trend && (
            <div className={`flex items-center gap-1.5 mt-3 text-xs font-medium ${trendColor}`}>
              <TrendIcon className="h-3 w-3 flex-shrink-0" />
              <span className="font-bold">{trend.value}</span>
              <span className="text-zinc-500 dark:text-zinc-400">{trend.label}</span>
            </div>
          )}

          {subValues && subValues.length > 0 && (
            <div className="mt-4 pt-4 border-t border-zinc-200 dark:border-zinc-700 grid grid-cols-2 gap-4">
              {subValues.map((sub, idx) => (
                <div key={idx} className="min-w-0">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{sub.label}</p>
                  <p className={`text-lg font-bold mt-0.5 truncate ${valueColorMap[sub.color || "default"]}`}>
                    {sub.value}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`rounded-xl p-3 shrink-0 ${iconBgMap[iconVariant]}`}>
          <span className={`h-8 w-8 flex items-center justify-center ${iconColorMap[iconVariant]}`}>
            {icon}
          </span>
        </div>
      </div>
    </div>
  );
}

// ============================================
// Custom Pie Label
// ============================================

function CustomPieLabel(props: {
  cx?: number;
  cy?: number;
  midAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  percent?: number;
  name?: string;
}) {
  const {
    cx = 0,
    cy = 0,
    midAngle = 0,
    outerRadius = 0,
    percent = 0,
    name,
  } = props;
  if (!name) return null;
  if (percent < 0.05) return null;
  const radius = outerRadius + 28;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text
      x={x}
      y={y}
      fill="currentColor"
      textAnchor={x > cx ? "start" : "end"}
      dominantBaseline="central"
      fontSize={11}
      fontWeight={500}
      className="fill-zinc-600 dark:fill-zinc-300"
    >
      {name} ({(percent * 100).toFixed(0)}%)
    </text>
  );
}

// ============================================
// Empty State Components
// ============================================

function EmptyDashboard() {
  return (
    <div className="animate-fade-in rounded-2xl border-2 border-dashed border-zinc-200 bg-white p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
      <div className="w-20 h-20 rounded-full bg-emerald-50 mx-auto mb-4 flex items-center justify-center dark:bg-emerald-900/20">
        <Wallet className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
      </div>
      <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
        Configura tu ingreso mensual
      </h3>
      <p className="text-zinc-500 dark:text-zinc-400 mb-6 max-w-xs mx-auto">
        Registra tu sueldo para ver el dashboard completo con gráficos y análisis.
      </p>
      <div className="text-xs text-zinc-400 dark:text-zinc-500">
        💡 Usa el botón &ldquo;Sueldo&rdquo; en la navegación
      </div>
    </div>
  );
}

function EmptyChart({ icon: Icon, title, description }: { icon: React.ComponentType<{ className?: string }>; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center mb-3 mx-auto">
        <Icon className="h-8 w-8 text-emerald-500 dark:text-emerald-400" />
      </div>
      <p className="text-zinc-500 dark:text-zinc-400 mb-1 font-medium">{title}</p>
      <p className="text-xs text-zinc-400 dark:text-zinc-500 max-w-xs">{description}</p>
    </div>
  );
}

// ============================================
// Main Dashboard Component
// ============================================

export function Dashboard() {
  const income = useFinanceStore((s) => s.income);
  const expenses = useFinanceStore((s) => s.expenses);
  const isLoading = useFinanceStore((s) => s.loading);
  const firstName = useFinanceStore((s) => s.firstName);
  const lastName = useFinanceStore((s) => s.lastName);

  // Hooks must be called unconditionally at the top
  const [filterCategory, setFilterCategory] = useState<string>("");

  const totalRealizadoMes = useMemo(() => {
    return expenses
      .filter((e) => e.type === "realizado")
      .reduce((sum, e) => sum + e.price, 0);
  }, [expenses]);

  const totalPlanificadoMes = useMemo(() => {
    return expenses
      .filter((e) => e.type === "planificado")
      .reduce((sum, e) => sum + e.price, 0);
  }, [expenses]);

  const disponible = income - totalRealizadoMes - totalPlanificadoMes;
  const gastoPct = income > 0 ? (totalRealizadoMes / income) * 100 : 0;
  const ahorroPct = income > 0 ? ((income - totalRealizadoMes) / income) * 100 : 0;

  const pieData = useMemo(() => {
    const totals: Record<string, number> = {};
    expenses
      .filter((e) => e.type === "realizado")
      .forEach((e) => {
        totals[e.category] = (totals[e.category] ?? 0) + e.price;
      });
    return Object.entries(totals)
      .filter(([, value]) => value > 0)
      .sort(([, a], [, b]) => b - a)
      .map(([name, value]) => ({
        name,
        value,
        color: CATEGORY_COLORS[name as ExpenseCategory] || "#64748b",
      }));
  }, [expenses]);

  const barData = useMemo(() => {
    const totals: Record<string, { realizado: number; planificado: number }> = {};
    expenses.forEach((e) => {
      if (!totals[e.category]) totals[e.category] = { realizado: 0, planificado: 0 };
      totals[e.category][e.type] = (totals[e.category][e.type] ?? 0) + e.price;
    });
    return Object.entries(totals)
      .filter(([, v]) => v.realizado > 0 || v.planificado > 0)
      .sort(([, a], [, b]) => (b.realizado + b.planificado) - (a.realizado + a.planificado))
      .map(([name, v]) => ({
        name,
        realizado: v.realizado,
        planificado: v.planificado,
      }));
  }, [expenses]);

  // Mostrar skeleton mientras carga (after hooks)
  if (isLoading) {
    return <DashboardSkeleton />;
  }

  // Early return for no income (after hooks)
  if (income === 0) {
    return <EmptyDashboard />;
  }

  return (
    <div className="animate-fade-in space-y-6">
      {/* Mensaje de bienvenida */}
      {(firstName || lastName) && (
        <div className="animate-slide-up rounded-xl bg-emerald-50 px-5 py-4 dark:bg-emerald-900/30 border border-emerald-100 dark:border-emerald-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
              <Wallet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-emerald-900 dark:text-emerald-100">
                ¡Bienvenido, {firstName || ""} {lastName || ""}!{" "}
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                Aquí tienes el resumen de tu mes actual
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ============================================
           SECCIÓN 1: KPI CARDS - 4 Tarjetas principales
           ============================================ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Ingreso + Disponible (ancho doble en lg) */}
        <KPICard
          staggerIndex={0}
          icon={<Wallet className="h-6 w-6" />}
          iconVariant="primary"
          label="Ingreso Mensual"
          value={formatCurrency(income)}
          valueColor="primary"
          subValues={[
            { label: "Disponible", value: formatCurrency(Math.abs(disponible)), color: disponible >= 0 ? "success" : "error" },
            { label: "Gastado", value: formatCurrency(totalRealizadoMes), color: "info" },
          ]}
          trend={{
            label: "del ingreso",
            value: `${((totalRealizadoMes + totalPlanificadoMes) / income * 100).toFixed(0)}%`,
            positive: disponible >= 0,
          }}
          className="lg:col-span-2"
        />

        {/* KPI 2: Total Gastado */}
        <KPICard
          staggerIndex={1}
          icon={<TrendingDown className="h-5 w-5" />}
          iconVariant="info"
          label="Total Gastado"
          value={formatCurrency(totalRealizadoMes)}
          valueColor="info"
          trend={{
            label: "del ingreso",
            value: `${gastoPct.toFixed(1)}%`,
            positive: gastoPct <= 80,
          }}
        />

        {/* KPI 3: Comprometido / Planificado */}
        <KPICard
          staggerIndex={2}
          icon={<CalendarClock className="h-5 w-5" />}
          iconVariant="warning"
          label="Comprometido"
          value={formatCurrency(totalPlanificadoMes)}
          valueColor="warning"
        />

        {/* KPI 4: Ahorro / Saldo */}
        <KPICard
          staggerIndex={3}
          icon={<PiggyBank className="h-5 w-5" />}
          iconVariant={disponible >= 0 ? "success" : "error"}
          label="Ahorro Neto"
          value={formatCurrency(income - totalRealizadoMes)}
          valueColor={disponible >= 0 ? "success" : "error"}
          trend={{
            label: "tasa de ahorro",
            value: `${ahorroPct.toFixed(0)}%`,
            positive: ahorroPct >= 20,
          }}
        />
      </div>

      {/* ============================================
           SECCIÓN 2: Progress Bar + Gráficos
           ============================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Columna izquierda: Progress + Pie Chart */}
        <div className="lg:col-span-2 space-y-6">
          {/* Progress Bar - Gastos vs Ingreso */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900 card-interactive">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Ejecución presupuestaria
              </span>
              <span className={`text-sm font-bold ${gastoPct > 100 ? "text-red-600 dark:text-red-400" : gastoPct > 80 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                {gastoPct.toFixed(1)}%
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-zinc-100 dark:bg-zinc-700 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-1000 ease-out ${
                  gastoPct > 100
                    ? "bg-red-500"
                    : gastoPct > 80
                    ? "bg-amber-500"
                    : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(gastoPct, 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400 mt-2">
              <span>0%</span>
              <span>50%</span>
              <span>80%</span>
              <span>100%</span>
              {gastoPct > 100 && (
                <span className="text-red-500 dark:text-red-400 font-medium">{gastoPct.toFixed(0)}%</span>
              )}
            </div>
            <div className="mt-3 flex items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Realizado: {formatCurrency(totalRealizadoMes)}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Planificado: {formatCurrency(totalPlanificadoMes)}
              </span>
              <span className={`flex items-center gap-1 ${disponible >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: disponible >= 0 ? "#10b981" : "#ef4444" }} />
                Libre: {formatCurrency(Math.abs(disponible))}
              </span>
            </div>
          </div>

          {/* Pie Chart - Distribución por Categoría */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 card-interactive">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <PieChartIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Distribución por Categoría
              </h3>
              {pieData.length > 0 && (
                <span className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {pieData.length} categorías
                </span>
              )}
            </div>

            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={340}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={75}
                    outerRadius={105}
                    paddingAngle={4}
                    dataKey="value"
                    labelLine={false}
                    label={CustomPieLabel}
                    isAnimationActive={true}
                    animationDuration={1000}
                    animationEasing="ease-out"
                  >
                    {pieData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={entry.color}
                        stroke="none"
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [formatCurrency(value as number), ""]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e4e4e7",
                      background: "#fff",
                      boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1)",
                      padding: "12px 16px",
                    }}
                    labelStyle={{ fontWeight: 600, color: "#18181b" }}
                    itemStyle={{ fontWeight: 500 }}
                  />
                  <Legend
                    layout="vertical"
                    align="right"
                    verticalAlign="middle"
                    iconType="circle"
                    iconSize={10}
                    formatter={(value) => (
                      <span
                        className="text-sm font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer hover:underline transition-colors"
                        onClick={() => setFilterCategory(String(value))}
                      >
                        {value}
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart
                icon={PieChartIcon}
                title="No hay gastos realizados"
                description="Registra gastos para ver la distribución por categorías"
              />
            )}

            {/* Leyenda interactiva compacta */}
            {pieData.length > 0 && (
              <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-700">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {pieData.slice(0, 5).map((entry) => {
                    const pct = ((entry.value / pieData.reduce((s, d) => s + d.value, 0)) * 100).toFixed(0);
                    return (
                      <button
                        key={entry.name}
                        onClick={() => setFilterCategory(entry.name)}
                        role="button"
                        tabIndex={0}
                        className="flex items-center gap-2 text-left px-2 py-1.5 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-xs font-medium text-zinc-700 dark:text-zinc-300 focus-ring-enhanced"
                        style={{ borderLeft: `3px solid ${entry.color}` }}
                        title={`Filtrar por ${entry.name}`}
                      >
                        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: entry.color }} />
                        <span className="truncate flex-1">{entry.name}</span>
                        <span className="ml-auto font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">{pct}%</span>
                      </button>
                    );
                  })}
                  {pieData.length > 5 && (
                    <button
                      role="button"
                      tabIndex={0}
                      className="flex items-center justify-center gap-2 px-2 py-1.5 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-xs font-medium text-zinc-500 dark:text-zinc-400 focus-ring-enhanced"
                    >
                      +{pieData.length - 5} más
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Columna derecha: Bar Chart + Ahorro Card */}
        <div className="space-y-6">
          {/* Bar Chart - Realizado vs Planificado */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 card-interactive">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Realizado vs Planificado
              </h3>
              {barData.length > 0 && (
                <span className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                  {barData.length} categorías
                </span>
              )}
            </div>

            {barData.length > 0 ? (
              <ResponsiveContainer width="100%" height={340}>
                <BarChart
                  data={barData}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  barSize={30}
                >
                  <CartesianGrid
                    strokeDasharray="4 4"
                    vertical={false}
                    stroke="#f1f5f9"
                    horizontal={true}
                    strokeWidth={0.5}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#52525b", fontWeight: 500 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#71717a" }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatCompactNumber}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      formatCurrency(value as number),
                      name === "realizado" ? "Realizado" : "Planificado",
                    ]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "none",
                      background: "#fff",
                      boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1)",
                      padding: "12px 16px",
                    }}
                    labelStyle={{ fontWeight: 600, color: "#18181b" }}
                    itemStyle={{ fontWeight: 500 }}
                  />
                  <Legend
                    formatter={(value) => (
                      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                        <span className={`w-3 h-3 rounded-full ${value === "Realizado" ? "bg-blue-500" : "bg-amber-500"}`} />
                        {value}
                      </span>
                    )}
                  />
                  <Bar
                    dataKey="realizado"
                    name="Realizado"
                    fill="#3b82f6"
                    radius={[8, 8, 0, 0]}
                    opacity={0.95}
                    isAnimationActive={true}
                    animationDuration={800}
                    animationEasing="ease-out"
                  >
                    <LabelList
                      dataKey="realizado"
                      position="top"
                      formatter={formatCompactNumber}
                      fontSize={9}
                      fill="#3b82f6"
                      fontWeight={600}
                      dy={-6}
                    />
                  </Bar>
                  <Bar
                    dataKey="planificado"
                    name="Planificado"
                    fill="#f59e0b"
                    radius={[8, 8, 0, 0]}
                    opacity={0.95}
                    isAnimationActive={true}
                    animationDuration={800}
                    animationEasing="ease-out"
                  >
                    <LabelList
                      dataKey="planificado"
                      position="top"
                      formatter={formatCompactNumber}
                      fontSize={9}
                      fill="#f59e0b"
                      fontWeight={600}
                      dy={-6}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart
                icon={BarChart2}
                title="Sin gastos para comparar"
                description="Registra gastos realizados y planificados por categoría"
              />
            )}

            {/* Leyenda compacta */}
            {barData.length > 0 && (
              <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-700">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    <span className="w-3 h-3 rounded-full bg-blue-500" />
                    Realizado
                  </span>
                  <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    <span className="w-3 h-3 rounded-full bg-amber-500" />
                    Planificado
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Tarjeta Ahorro Rápida */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 card-interactive">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${(income - totalRealizadoMes) >= 0 ? "bg-emerald-100 dark:bg-emerald-900/30" : "bg-red-100 dark:bg-red-900/30"}`}>
                  <PiggyBank className={`h-5 w-5 ${(income - totalRealizadoMes) >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`} />
                </div>
                <div>
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">Ahorro del Mes</p>
                  <p className={`text-2xl font-bold ${(income - totalRealizadoMes) >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                    {formatCurrency(income - totalRealizadoMes)}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">vs Ingreso</p>
                <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  {ahorroPct.toFixed(0)}%
                </p>
                <p className={`text-xs mt-0.5 ${ahorroPct >= 20 ? "text-emerald-600 dark:text-emerald-400" : ahorroPct >= 10 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}`}>
                  {ahorroPct >= 20 ? "🎉 Meta alcanzada" : ahorroPct >= 10 ? "👍 Buen camino" : "⚠️ Revisar gastos"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}