import { create } from "zustand";
import type { Expense } from "@/types";
import type { SalaryDto } from "@/lib/api/client";
import type { ExpenseFormData } from "@/lib/validations";
import { expensesApi, salariesApi, profileApi } from "@/lib/api/client";
import { notify } from "@/lib/notify";
import {
  getLocalExpensesByMonth,
  putLocalExpense,
  updateLocalExpense,
  deleteLocalExpense,
  getLocalSalary,
  putLocalSalary,
  getPendingCount,
} from "@/lib/local-db";
import { checkAndSync, clearLocalQueueOnAuthError } from "@/lib/sync-service";

/**
 * Store financiero (con soporte offline - Etapa B):
 * - Intenta API primero; si falla (servidor caído), usa IndexedDB local.
 * - Operaciones se encolan en syncQueue para sincronizar cuando el servidor vuelva.
 * - Estado online/offline visible en UI.
 * - NO persiste en localStorage (solo IndexedDB + caché en memoria del mes activo).
 */

interface FinanceStore {
  /** Mes/año en contexto (lo cambia el MonthSelector — RF-15). */
  year: number;
  month: number;
  /** Sueldo del mes en contexto (0 = no registrado). */
  income: number;
  /** Último sueldo registrado en cualquier mes (para sugerirlo — RF-08). */
  suggestedIncome: number;
  /** Gastos del mes en contexto. */
  expenses: Expense[];
  loading: boolean;
  error: string | null;
  /** Indica si el servidor está alcanzable (online) o no (offline). */
  isOnline: boolean;
  /** Número de operaciones pendientes de sincronizar. */
  pendingSyncCount: number;
  /** Nombre del usuario (para saludo personalizado). */
  firstName: string | null;
  lastName: string | null;
  /** Carga sueldo + gastos de un mes. Por defecto el mes actual. */
  loadMonth: (year?: number, month?: number) => Promise<void>;
  /** Cambia el mes en contexto y carga sus datos. */
  setMonth: (year: number, month: number) => Promise<void>;
  setIncome: (amount: number) => Promise<void>;
  addExpense: (data: ExpenseFormData) => Promise<void>;
  updateExpense: (id: string, data: Partial<ExpenseFormData>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  /** Acción rápida: planificado → realizado (RF-14). */
  markAsRealized: (id: string) => Promise<void>;
  clearError: () => void;
  /** Fuerza una comprobación de conectividad y sincroniza si hay pendientes. */
  checkConnectionAndSync: () => Promise<void>;
  /** Sincronización manual (botón reintentar en UI). */
  syncPending: () => Promise<void>;
  /** Actualiza el contador de pendientes. */
  refreshPendingCount: () => Promise<void>;
}

const now = new Date();

// Sonda ligera para detectar si el servidor responde (no basta navigator.onLine con Tailscale)
async function checkServerReachable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch("/api/auth/me", {
      method: "HEAD",
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);
    return res.ok || res.status === 401; // 401 = servidor responde pero sin sesión
  } catch {
    return false;
  }
}

export const useFinanceStore = create<FinanceStore>()((set, get) => ({
  year: now.getFullYear(),
  month: now.getMonth() + 1,
  income: 0,
  suggestedIncome: 0,
  expenses: [],
  loading: false,
  error: null,
  isOnline: true,
  pendingSyncCount: 0,
  firstName: null,
  lastName: null,
  clearError: () => set({ error: null }),

  loadMonth: async (year, month) => {
    const y = year ?? get().year;
    const m = month ?? get().month;
    set({ year: y, month: m, loading: true, error: null });

    const online = await checkServerReachable();
    set({ isOnline: online });

    if (online) {
      try {
        const [
          salariesResult,
          expensesResult,
          allSalariesResult,
          profile,
        ] = await Promise.all([
          salariesApi.list(y, m),
          expensesApi.list(y, m),
          salariesApi.list(),
          profileApi.me(),
        ]);
        const salaries = Array.isArray(salariesResult) ? salariesResult : [];
        // Remover duplicates por (year, month) quedando solo el más reciente por mes
        const salariesUnique: SalaryDto[] = [];
        const seen = new Set<string>();
        for (const s of salaries) {
          const key = `${s.year}-${s.month}`;
          if (!seen.has(key)) {
            seen.add(key);
            salariesUnique.push(s);
          }
        }
        const expenses = Array.isArray(expensesResult) ? expensesResult : expensesResult?.data ?? [];
        const allSalaries = Array.isArray(allSalariesResult) ? allSalariesResult : [];
        const latest = [...allSalaries].sort(
          (a, b) => b.year - a.year || b.month - a.month
        )[0];
        set({
          income: salariesUnique[0]?.amount ?? 0,
          suggestedIncome: latest?.amount ?? 0,
          expenses,
          loading: false,
          firstName: profile.firstName,
          lastName: profile.lastName,
        });
        await get().refreshPendingCount();
        return;
      } catch (e) {
        // Si falla la API aunque el servidor parecía online, caemos a local
        if (process.env.NODE_ENV !== "production") {
          console.warn("API falló, usando datos locales:", e);
        }
      }
    }

    // --- MODO OFFLINE: cargar desde IndexedDB ---
    set({ isOnline: false });
    try {
      const [localExpenses, localSalary, pendingCount] = await Promise.all([
        getLocalExpensesByMonth(y, m),
        getLocalSalary(y, m),
        getPendingCount(),
      ]);
      // Mapear LocalExpense -> Expense (quitar campos internos)
      const expenses: Expense[] = localExpenses.map(({ localId: _localId, pendingSync: _pendingSync, updatedAt: _updatedAt, ...e }) => e);
      set({
        income: localSalary?.amount ?? 0,
        suggestedIncome: 0, // no tenemos historial completo offline
        expenses,
        loading: false,
        pendingSyncCount: pendingCount,
        error: "Sin conexión — mostrando datos guardados localmente",
      });
    } catch {
      set({
        loading: false,
        error: "No se pudieron cargar los datos locales",
      });
    }
  },

  setMonth: (year, month) => get().loadMonth(year, month),

  setIncome: async (amount) => {
    const { year, month } = get();
    const online = get().isOnline;

    if (online) {
      try {
        await salariesApi.save({ year, month, amount });
        set({ income: amount });
        notify("Sueldo guardado correctamente");
        return;
      } catch {
        // Caer a modo offline si falla
        if (process.env.NODE_ENV !== "production") {
          console.warn("API save falló, guardando local");
        }
        set({ isOnline: false });
      }
    }

    // OFFLINE
    await putLocalSalary(year, month, amount);
    set({ income: amount, pendingSyncCount: await getPendingCount() });
    notify("Sueldo guardado localmente (se sincronizará al conectar)");
  },

  addExpense: async (data) => {
    const { year, month } = get();
    const online = get().isOnline;
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    const belongsToCurrentMonth = data.date.startsWith(prefix);

    if (online) {
      try {
        const created = await expensesApi.create(data);
        if (belongsToCurrentMonth) {
          set((state) => ({ expenses: [created, ...state.expenses] }));
        }
        notify("Gasto agregado correctamente");
        return;
      } catch {
        if (process.env.NODE_ENV !== "production") {
          console.warn("API create falló, guardando local");
        }
        set({ isOnline: false });
      }
    }

    // OFFLINE: guardar en IndexedDB con ID temporal
    const localExpense = await putLocalExpense({
      ...data,
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    });
    if (belongsToCurrentMonth) {
      // Convertir LocalExpense -> Expense para el estado
      const { localId: _localId, pendingSync: _pendingSync, updatedAt: _updatedAt, ...expenseForState } = localExpense;
      set((state) => ({ expenses: [expenseForState, ...state.expenses] }));
    }
    set({ pendingSyncCount: await getPendingCount() });
    notify("Gasto guardado localmente (se sincronizará al conectar)");
  },

  updateExpense: async (id, data) => {
    const online = get().isOnline;

    if (online) {
      try {
        const updated = await expensesApi.update(id, data);
        set((state) => ({
          expenses: state.expenses.map((exp) => (exp.id === id ? updated : exp)),
        }));
        notify("Gasto actualizado correctamente");
        return;
      } catch {
        if (process.env.NODE_ENV !== "production") {
          console.warn("API update falló, guardando local");
        }
        set({ isOnline: false });
      }
    }

    // OFFLINE
    await updateLocalExpense(id, data);
    const pendingCount = await getPendingCount();
    set((state) => ({
      expenses: state.expenses.map((exp) =>
        exp.id === id ? { ...exp, ...data } : exp
      ),
    }));
    set({ pendingSyncCount: pendingCount });
    notify("Gasto actualizado localmente (se sincronizará al conectar)");
  },

  markAsRealized: async (id) => {
    await get().updateExpense(id, { type: "realizado" } as Partial<ExpenseFormData>);
    notify("Gasto marcado como realizado");
  },

  deleteExpense: async (id) => {
    const online = get().isOnline;

    if (online) {
      try {
        await expensesApi.remove(id);
        set((state) => ({
          expenses: state.expenses.filter((exp) => exp.id !== id),
        }));
        notify("Gasto eliminado");
        return;
      } catch {
        if (process.env.NODE_ENV !== "production") {
          console.warn("API delete falló, eliminando local");
        }
        set({ isOnline: false });
      }
    }

    // OFFLINE
    await deleteLocalExpense(id);
    const pendingCount = await getPendingCount();
    set((state) => ({
      expenses: state.expenses.filter((exp) => exp.id !== id),
    }));
    set({ pendingSyncCount: pendingCount });
    notify("Gasto eliminado localmente (se sincronizará al conectar)");
  },

  checkConnectionAndSync: async () => {
    const { online, result } = await checkAndSync();
    const wasOnline = get().isOnline;
    set({ isOnline: online });

    if (online && !wasOnline) {
      notify("Conexión recuperada — sincronizando...");
    }

    if (result) {
      const { synced, failed, errors } = result;
      if (synced > 0) notify(`${synced} operaciones sincronizadas`);
      if (failed > 0) {
        const msg = errors.slice(0, 3).join("; ");
        notify(`Sincronización parcial: ${failed} fallaron (${msg})`);
      }
      if (errors.some((e) => e.includes("AUTH_EXPIRED"))) {
        await clearLocalQueueOnAuthError();
        notify("Sesión expirada — vuelva a iniciar sesión");
        if (typeof window !== "undefined") window.location.href = "/login";
        return;
      }
    }

    await get().refreshPendingCount();
  },

  refreshPendingCount: async () => {
    const count = await getPendingCount();
    set({ pendingSyncCount: count });
  },

  // Sincronización manual (botón reintentar)
  syncPending: async () => {
    const { online, result } = await checkAndSync();
    set({ isOnline: online });
    if (!online) {
      notify("Servidor no disponible — intente más tarde");
      return;
    }
    if (result && result.synced === 0 && result.failed === 0) {
      notify("Sin operaciones pendientes");
    }
    await get().refreshPendingCount();
  },
}));