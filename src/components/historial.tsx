"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import {
  expensesApi,
  salariesApi,
  ApiError,
  type SalaryDto,
} from "@/lib/api/client";
import type { Expense } from "@/types";
import {
  gastosDelMes,
  totalRealizado,
  totalPlanificado,
  ahorroDelMes,
} from "@/lib/calculations";
import { formatCurrency } from "@/lib/utils";
import {
  LineChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { ChevronLeft, ChevronRight, History, TrendingUp, TrendingDown, Target } from "lucide-react";

const MONTH_NAMES_SHORT = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

const MONTH_NAMES_FULL = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

interface MonthRow {
  month: number;
  sueldo: number;
  gastado: number;
  comprometido: number;
  ahorro: number;
}

function buildRows(salaries: SalaryDto[], expenses: Expense[], year: number): MonthRow[] {
  return Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    const salary = salaries.find((s) => s.year === year && s.month === m);
    const delMes = gastosDelMes(expenses, year, m);
    const gastado = totalRealizado(delMes);
    return {
      month: m,
      sueldo: salary?.amount ?? 0,
      gastado,
      comprometido: totalPlanificado(delMes),
      ahorro: salary ? ahorroDelMes(salary.amount, gastado) : 0,
    };
  });
}

function monthFullName(month: number): string {
  return MONTH_NAMES_FULL[month - 1];
}

export function Historial() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [salariesData, setSalariesData] = useState<SalaryDto[]>([]);
  const [expensesData, setExpensesData] = useState<Expense[]>([]);
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo(
    () => buildRows(salariesData, expensesData, year),
    [salariesData, expensesData, year]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [salariesResult, expensesResult] = await Promise.all([
          salariesApi.list(year),
          expensesApi.list(year),
        ]);
        if (cancelled) return;
        setSalariesData(salariesResult.data);
        setExpensesData(expensesResult.data);
        setError(null);
      } catch (e) {
        if (cancelled) return;
        setError(
          e instanceof ApiError
            ? e.message
            : "No se pudo cargar el historial. ¿Está el servidor disponible?"
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [year]);

  if (error) {
    return (
      <div className="animate-slide-up rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (!rows) {
    return (
      <div className="flex items-center justify-center py-16 text-sm text-zinc-500 dark:text-zinc-400">
        Cargando historial...
      </div>
    );
  }

  const hasData = rows.some((r: MonthRow) => r.sueldo > 0 || r.gastado > 0);

  type Totals = Pick<MonthRow, "sueldo" | "gastado" | "comprometido" | "ahorro">;
  const totals = rows.reduce(
    (acc: Totals, r: MonthRow) => ({
      sueldo: acc.sueldo + r.sueldo,
      gastado: acc.gastado + r.gastado,
      comprometido: acc.comprometido + r.comprometido,
      ahorro: acc.ahorro + r.ahorro,
    }),
    { sueldo: 0, gastado: 0, comprometido: 0, ahorro: 0 }
  );

  const monthsWithGasto = rows.filter((r: MonthRow) => r.gastado > 0).length;
  const promedioGastado = monthsWithGasto > 0 ? totals.gastado / monthsWithGasto : 0;
  const mesMayorGasto = rows.reduce((max: MonthRow, r: MonthRow) => r.gastado > max.gastado ? r : max, rows[0]);
  const mesMayorAhorro = rows.reduce((max: MonthRow, r: MonthRow) => r.ahorro > max.ahorro ? r : max, rows[0]);

  const chartData = rows.map((r: MonthRow) => ({
    name: MONTH_NAMES_SHORT[r.month - 1],
    Ingreso: r.sueldo,
    Gastado: r.gastado,
  }));

  return (
    <div className="animate-fade-in space-y-6">
      {/* Year selector + Stats */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center">
              <History className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Historial Anual</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Resumen de {year}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900">
            <button
              onClick={() => setYear((y) => y - 1)}
              title="Año anterior"
              aria-label="Año anterior"
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 transition-colors cursor-pointer dark:text-zinc-400 dark:hover:bg-zinc-800 touch-target"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[60px] text-center text-sm font-semibold text-zinc-900 dark:text-zinc-100 select-none">{year}</span>
            <button
              onClick={() => setYear((y) => y + 1)}
              title="Año siguiente"
              aria-label="Año siguiente"
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 transition-colors cursor-pointer dark:text-zinc-400 dark:hover:bg-zinc-800 touch-target"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 card-interactive">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Ingreso Total</p>
                <p className="text-xl font-bold text-zinc-900 dark:text-zinc-100 mt-1">{formatCurrency(totals.sueldo)}</p>
              </div>
              <div className="rounded-xl bg-emerald-100 p-2 dark:bg-emerald-900/30 shrink-0">
                <TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 card-interactive">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Total Gastado</p>
                <p className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-1">{formatCurrency(totals.gastado)}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Promedio: {formatCurrency(Math.round(totals.gastado / rows.filter((r: MonthRow) => r.gastado > 0).length || 1))}/mes</p>
              </div>
              <div className="rounded-xl bg-blue-100 p-2 dark:bg-blue-900/30 shrink-0">
                <TrendingDown className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 card-interactive">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Comprometido</p>
                <p className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">{formatCurrency(totals.comprometido)}</p>
              </div>
              <div className="rounded-xl bg-amber-100 p-2 dark:bg-amber-900/30 shrink-0">
                <Target className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 card-interactive">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Ahorro Neto</p>
                <p className={`text-xl font-bold mt-1 ${totals.ahorro >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {formatCurrency(totals.ahorro)}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {totals.sueldo > 0 ? `${((totals.ahorro / totals.sueldo) * 100).toFixed(1)}% del ingreso` : '—'}
                </p>
              </div>
              <div className={`rounded-xl p-2 ${totals.ahorro >= 0 ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-red-100 dark:bg-red-900/30'} shrink-0`}>
                {totals.ahorro >= 0 ? (
                  <TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <TrendingDown className="h-5 w-5 text-red-600 dark:text-red-400" />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">Mes con mayor gasto</p>
            <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{monthFullName(mesMayorGasto.month)}</p>
            <p className="text-sm text-red-600 dark:text-red-400 mt-1">{formatCurrency(mesMayorGasto.gastado)}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">Mes con mayor ahorro</p>
            <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{monthFullName(mesMayorAhorro.month)}</p>
            <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-1">{formatCurrency(mesMayorAhorro.ahorro)}</p>
          </div>
        </div>
      </div>

      {!hasData ? (
        <div className="animate-slide-up flex flex-col items-center justify-center py-16 text-center rounded-2xl border-2 border-dashed border-zinc-200 dark:border-zinc-700">
          <p className="text-zinc-500 dark:text-zinc-400">No hay datos registrados en {year}.</p>
        </div>
      ) : (
        <>
          {/* Gráfico ingreso vs gastado por mes */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 card-interactive">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Ingreso vs Gastado por mes
              </h3>
            </div>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e4e4e7" strokeWidth={0.5} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#71717a", fontWeight: 500 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#71717a" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) =>
                    value >= 1000000
                      ? `${(value / 1000000).toFixed(1)}M`
                      : value >= 1000
                        ? `${(value / 1000).toFixed(0)}k`
                        : value.toString()
                  }
                />
                <Tooltip
                  formatter={(value) => formatCurrency(value as number)}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e4e4e7",
                    background: "#fff",
                    boxShadow: "var(--shadow-card-hover)",
                    padding: "12px 16px",
                  }}
                  labelStyle={{ fontWeight: 600, color: "var(--color-zinc-900)" }}
                  itemStyle={{ fontWeight: 500 }}
                />
                <Legend
                  layout="horizontal"
                  align="center"
                  verticalAlign="bottom"
                  iconType="line"
                  iconSize={12}
                  formatter={(value) => (
                    <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1 cursor-pointer hover:underline transition-colors" onClick={() => {}}>
                      <span className={`w-3 h-3 rounded-full ${value === "Ingreso" ? "bg-emerald-500" : "bg-blue-500"}`} />
                      {value}
                    </span>
                  )}
                />
                {/* Área sutil bajo Ingreso */}
                <Area
                  type="monotone"
                  dataKey="Ingreso"
                  stroke="#10b981"
                  strokeWidth={0}
                  fill="#10b981"
                  fillOpacity={0.12}
                  isAnimationActive={true}
                  animationDuration={1000}
                  animationEasing="ease-out"
                />
                <Line
                  type="monotone"
                  dataKey="Ingreso"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 5, strokeWidth: 2, fill: '#fff', stroke: "#10b981" }}
                  activeDot={{ r: 8, strokeWidth: 3, fill: "#10b981" }}
                  isAnimationActive={true}
                  animationDuration={1000}
                  animationEasing="ease-out"
                />
                <Line
                  type="monotone"
                  dataKey="Gastado"
                  stroke="#3b82f6"
                  strokeWidth={3}
                  dot={{ r: 5, strokeWidth: 2, fill: '#fff', stroke: "#3b82f6" }}
                  activeDot={{ r: 8, strokeWidth: 3, fill: "#3b82f6" }}
                  isAnimationActive={true}
                  animationDuration={1000}
                  animationEasing="ease-out"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Tabla resumen anual */}
          <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-700">
            <table className="w-full text-sm table-zebra">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50">
                  <th className="py-3 px-4 text-left font-semibold text-zinc-600 dark:text-zinc-400 tracking-wide uppercase text-xs">Mes</th>
                  <th className="py-3 px-4 text-right font-semibold text-zinc-600 dark:text-zinc-400 tracking-wide uppercase text-xs">Sueldo</th>
                  <th className="py-3 px-4 text-right font-semibold text-zinc-600 dark:text-zinc-400 tracking-wide uppercase text-xs">Gastado</th>
                  <th className="py-3 px-4 text-right font-semibold text-zinc-600 dark:text-zinc-400 tracking-wide uppercase text-xs">Comprometido</th>
                  <th className="py-3 px-4 text-right font-semibold text-zinc-600 dark:text-zinc-400 tracking-wide uppercase text-xs">Ahorro</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r: MonthRow) => (
                  <tr key={r.month} className="border-b border-zinc-100 last:border-0 dark:border-zinc-700">
                    <td className="py-3 px-4 font-medium text-zinc-900 dark:text-zinc-100">{monthFullName(r.month)}</td>
                    <td className="py-3 px-4 text-right text-zinc-600 dark:text-zinc-300">{r.sueldo > 0 ? formatCurrency(r.sueldo) : "—"}</td>
                    <td className="py-3 px-4 text-right text-zinc-600 dark:text-zinc-300">{r.gastado > 0 ? formatCurrency(r.gastado) : "—"}</td>
                    <td className="py-3 px-4 text-right text-zinc-600 dark:text-zinc-300">{r.comprometido > 0 ? formatCurrency(r.comprometido) : "—"}</td>
                    <td className={`py-3 px-4 text-right font-medium ${r.ahorro < 0 ? 'text-red-600 dark:text-red-400' : r.sueldo > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400 dark:text-zinc-500'}`}>
                      {r.sueldo > 0 ? formatCurrency(r.ahorro) : "—"}
                    </td>
                  </tr>
                ))}
                <tr className="border-t-2 border-zinc-200 bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800/50 font-semibold">
                  <td className="py-3 px-4 text-zinc-900 dark:text-zinc-100">Total</td>
                  <td className="py-3 px-4 text-right text-zinc-900 dark:text-zinc-100">{formatCurrency(totals.sueldo)}</td>
                  <td className="py-3 px-4 text-right text-zinc-900 dark:text-zinc-100">{formatCurrency(totals.gastado)}</td>
                  <td className="py-3 px-4 text-right text-zinc-900 dark:text-zinc-100">{formatCurrency(totals.comprometido)}</td>
                  <td className={`py-3 px-4 text-right ${totals.ahorro < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {formatCurrency(totals.ahorro)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}