"use client";

import { useState, useMemo } from "react";
import { useFinanceStore } from "@/store/finance-store";
import type { Expense, ExpenseType } from "@/types";
import { EXPENSE_CATEGORIES } from "@/types";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Pencil, Trash2, Search, Plus, Check, ChevronUp, ChevronDown, Filter, X } from "lucide-react";
import { ExpenseForm } from "./expense-form";
import { ExpenseListSkeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// SortIcon component outside the main component to avoid "created during render" error
// sortKey en lugar de key (key es prop especial de React)
function SortIcon({ sortKey, sortConfig }: { sortKey: string; sortConfig: { key: string; direction: "asc" | "desc" } }) {
  if (sortConfig.key !== sortKey) return <Filter className="h-3 w-3 text-zinc-400" />;
  return sortConfig.direction === "asc" ? <ChevronUp className="h-3 w-3 text-emerald-500" /> : <ChevronDown className="h-3 w-3 text-emerald-500" />;
}

export function ExpenseList() {
  const expenses = useFinanceStore((s) => s.expenses);
  const deleteExpense = useFinanceStore((s) => s.deleteExpense);
  const markAsRealized = useFinanceStore((s) => s.markAsRealized);
  const isLoading = useFinanceStore((s) => s.loading);

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "date", direction: "desc" });
  const [isCompact, setIsCompact] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  // All hooks must be called unconditionally at the top
  const filteredExpenses = useMemo(() => {
    const result = expenses
      .filter((e) => {
        if (filterCategory && e.category !== filterCategory) return false;
        if (filterType && e.type !== filterType) return false;
        if (dateFrom && e.date < dateFrom) return false;
        if (dateTo && e.date > dateTo) return false;
        if (search) {
          const s = search.toLowerCase();
          return (
            e.productName.toLowerCase().includes(s) ||
            e.description?.toLowerCase().includes(s) ||
            e.category.toLowerCase().includes(s)
          );
        }
        return true;
      });

    // Sorting
    result.sort((a, b) => {
      let aVal: string | number = a[sortConfig.key as keyof Expense];
      let bVal: string | number = b[sortConfig.key as keyof Expense];
      if (typeof aVal === "string") aVal = aVal.toLowerCase();
      if (typeof bVal === "string") bVal = bVal.toLowerCase();
      if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });

    return result;
  }, [expenses, filterCategory, filterType, dateFrom, dateTo, search, sortConfig]);

  // Early returns after all hooks
  if (isLoading) {
    return <ExpenseListSkeleton />;
  }

  const requestSort = (key: string) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const getTypeLabel = (type: ExpenseType) => (type === "realizado" ? "Realizado" : "Planificado");
  const getTypeBadgeColor = (type: ExpenseType) =>
    type === "realizado"
      ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
      : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";

  const openEdit = (expense: Expense) => {
    setEditingExpense(expense);
    setFormOpen(true);
  };

  const handleFormClose = (open: boolean) => {
    setFormOpen(open);
    if (!open) setEditingExpense(null);
  };

  const clearFilters = () => {
    setFilterCategory("");
    setFilterType("");
    setDateFrom("");
    setDateTo("");
    setSearch("");
  };

  const hasActiveFilters = filterCategory || filterType || dateFrom || dateTo || search;

  return (
    <div className="space-y-4">
      {/* Header + Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
            <Search className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Gastos Registrados</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {expenses.length} gasto{expenses.length !== 1 ? "s" : ""} en total
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsCompact(!isCompact)}
            className="gap-1 min-h-[44px]"
            title={isCompact ? "Modo normal" : "Modo compacto"}
          >
            {isCompact ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            <span className="hidden sm:inline">Compacto</span>
          </Button>
          <Button
            onClick={() => {
              setEditingExpense(null);
              setFormOpen(true);
            }}
            className="gap-2 min-h-[44px]"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Nuevo gasto</span>
          </Button>
        </div>
      </div>

      {/* Unified Toolbar: Search + Filters + Compact Toggle */}
      <div className="flex flex-col sm:flex-row gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50">
        {/* Search */}
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-zinc-400 shrink-0" />
          <input
            type="text"
            placeholder="Buscar por nombre, descripción o categoría..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          />
        </div>

        {/* Category Filter */}
        <Select
          options={[
            { value: "", label: "Todas las categorías" },
            ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })),
          ]}
          value={filterCategory}
          onChange={setFilterCategory}
          className="min-w-[160px] flex-1 sm:flex-none"
        />

        {/* Type Filter */}
        <Select
          options={[
            { value: "", label: "Todos los tipos" },
            { value: "realizado", label: "Realizado" },
            { value: "planificado", label: "Planificado" },
          ]}
          value={filterType}
          onChange={setFilterType}
          className="min-w-[140px] flex-1 sm:flex-none"
        />

        {/* Date Range */}
        <div className="flex items-center gap-1 flex-1 sm:flex-none min-w-[280px]">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            title="Desde"
            aria-label="Fecha desde"
          />
          <span className="text-zinc-400 px-1">–</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            title="Hasta"
            aria-label="Fecha hasta"
          />
        </div>

        {/* Clear Filters */}
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100">
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Limpiar</span>
          </Button>
        )}
      </div>

      {/* Table */}
      {expenses.length === 0 ? (
        <div className="animate-fade-in flex flex-col items-center justify-center py-16 text-center rounded-2xl border-2 border-dashed border-zinc-200 dark:border-zinc-700">
          <div className="w-20 h-20 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mb-4">
            <Search className="h-10 w-10 text-zinc-400" />
          </div>
          <p className="text-zinc-500 dark:text-zinc-400 mb-2">No hay gastos registrados todavía.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingExpense(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Registrar primer gasto
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-700">
          <table className={`w-full text-sm ${isCompact ? "compact-table" : "table-zebra"}`}>
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50 sticky top-0 z-10">
                <th
                  className={`py-3 px-4 text-left font-semibold text-zinc-600 dark:text-zinc-400 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-700 ${isCompact ? "px-2" : ""}`}
                  onClick={() => requestSort("productName")}
                >
                  <div className="inline-flex items-center gap-1">
                    <span>Producto</span>
                    <SortIcon sortKey="productName" sortConfig={sortConfig} />
                  </div>
                </th>
                <th
                  className={`py-3 px-4 text-left font-semibold text-zinc-600 dark:text-zinc-400 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-700 ${isCompact ? "px-2" : ""}`}
                  onClick={() => requestSort("category")}
                >
                  <div className="inline-flex items-center gap-1">
                    <span>Categoría</span>
                    <SortIcon sortKey="category" sortConfig={sortConfig} />
                  </div>
                </th>
                <th
                  className={`py-3 px-4 text-right font-semibold text-zinc-600 dark:text-zinc-400 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-700 ${isCompact ? "px-2" : ""}`}
                  onClick={() => requestSort("price")}
                >
                  <div className="inline-flex items-center justify-end gap-1">
                    <span>Valor</span>
                    <SortIcon sortKey="price" sortConfig={sortConfig} />
                  </div>
                </th>
                <th
                  className={`py-3 px-4 text-center font-semibold text-zinc-600 dark:text-zinc-400 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-700 ${isCompact ? "px-2" : ""}`}
                  onClick={() => requestSort("type")}
                >
                  <div className="inline-flex items-center justify-center gap-1">
                    <span>Tipo</span>
                    <SortIcon sortKey="type" sortConfig={sortConfig} />
                  </div>
                </th>
                <th
                  className={`py-3 px-4 text-left font-semibold text-zinc-600 dark:text-zinc-400 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-700 ${isCompact ? "px-2" : ""}`}
                  onClick={() => requestSort("date")}
                >
                  <div className="inline-flex items-center gap-1">
                    <span>Fecha</span>
                    <SortIcon sortKey="date" sortConfig={sortConfig} />
                  </div>
                </th>
                <th className={`py-3 px-4 text-right font-semibold text-zinc-600 dark:text-zinc-400 ${isCompact ? "px-2" : ""}`}>
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500 dark:text-zinc-400">
                    No se encontraron gastos con esos filtros.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((expense) => (
                  <tr
                    key={expense.id}
                    className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/30 transition-colors"
                  >
                    <td className={`py-3 px-4 ${isCompact ? "px-2 py-2" : ""}`}>
                      <p className="font-medium text-zinc-900 dark:text-zinc-100 truncate max-w-xs">{expense.productName}</p>
                      {expense.description && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate max-w-xs">{expense.description}</p>
                      )}
                    </td>
                    <td className={`py-3 px-4 text-zinc-600 dark:text-zinc-300 ${isCompact ? "px-2" : ""}`}>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                        {expense.category}
                      </span>
                    </td>
                    <td className={`py-3 px-4 text-right font-medium text-zinc-900 dark:text-zinc-100 ${isCompact ? "px-2" : ""}`}>
                      {formatCurrency(expense.price)}
                    </td>
                    <td className={`py-3 px-4 text-center ${isCompact ? "px-2" : ""}`}>
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getTypeBadgeColor(expense.type)}`}>
                        {getTypeLabel(expense.type)}
                      </span>
                    </td>
                    <td className={`py-3 px-4 text-zinc-500 dark:text-zinc-400 text-sm ${isCompact ? "px-2" : ""}`}>
                      {formatDate(expense.date)}
                    </td>
                    <td className={`py-3 px-4 text-right ${isCompact ? "px-2" : ""}`}>
                      <div className="flex items-center justify-end gap-1">
                        {/* Acción rápida: planificado → realizado */}
                        {expense.type === "planificado" && (
                          <button
                            onClick={() => void markAsRealized(expense.id)}
                            className="rounded-lg p-2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/30 transition-colors cursor-pointer touch-target"
                            title="Marcar como realizado"
                            aria-label="Marcar como realizado"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => openEdit(expense)}
                          className="rounded-lg p-2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-700 transition-colors cursor-pointer touch-target"
                          title="Editar"
                          aria-label="Editar gasto"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(expense)}
                          className="rounded-lg p-2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors cursor-pointer touch-target"
                          title="Eliminar"
                          aria-label="Eliminar gasto"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <ExpenseForm
        open={formOpen}
        onOpenChange={handleFormClose}
        expense={editingExpense}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={() => setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar gasto</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar el gasto &ldquo;
              {deleteTarget?.productName}&rdquo;? Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) void deleteExpense(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}