import { describe, it, expect } from "vitest";
import type { Expense, ExpenseCategory, ExpenseType } from "@/types";
import {
  totalPorTipo,
  totalRealizado,
  totalPlanificado,
  saldoDisponible,
  porcentajeGasto,
  colorPorcentaje,
  ahorroDelMes,
  totalesPorCategoria,
  totalesPorCategoriaYTipo,
  gastosDelMes,
  totalPagadoVivienda,
  restanteVivienda,
  porcentajeVivienda,
} from "@/lib/calculations";

// Helpers para crear gastos de prueba
const createExpense = (overrides: Partial<Expense> = {}): Expense => ({
  id: "test-id",
  category: "Alimentación",
  productName: "Test",
  description: "",
  price: 100000,
  type: "realizado",
  date: "2026-01-15",
  ...overrides,
});

const mockExpenses: Expense[] = [
  createExpense({ id: "1", category: "Alimentación", price: 150000, type: "realizado", date: "2026-01-10" }),
  createExpense({ id: "2", category: "Transporte", price: 80000, type: "planificado", date: "2026-01-15" }),
  createExpense({ id: "3", category: "Alimentación", price: 50000, type: "realizado", date: "2026-01-20" }),
  createExpense({ id: "4", category: "Vivienda/Arriendo", price: 1200000, type: "planificado", date: "2026-01-01" }),
  createExpense({ id: "5", category: "Entretenimiento", price: 30000, type: "realizado", date: "2026-02-05" }), // Otro mes
];

describe("calculations.ts — Motores de cálculo (PROYECTO.md §10)", () => {
  describe("totalPorTipo", () => {
    it("suma solo gastos del tipo indicado", () => {
      expect(totalPorTipo(mockExpenses, "realizado")).toBe(230000); // 150000 + 50000 + 30000
      expect(totalPorTipo(mockExpenses, "planificado")).toBe(1280000); // 80000 + 1200000
    });

    it("devuelve 0 si no hay gastos de ese tipo", () => {
      const soloRealizado = mockExpenses.filter((e) => e.type === "realizado");
      expect(totalPorTipo(soloRealizado, "planificado")).toBe(0);
    });

    it("devuelve 0 con array vacío", () => {
      expect(totalPorTipo([], "realizado")).toBe(0);
    });
  });

  describe("totalRealizado / totalPlanificado", () => {
    it("totalRealizado delega en totalPorTipo con 'realizado'", () => {
      expect(totalRealizado(mockExpenses)).toBe(230000);
    });

    it("totalPlanificado delega en totalPorTipo con 'planificado'", () => {
      expect(totalPlanificado(mockExpenses)).toBe(1280000);
    });
  });

  describe("saldoDisponible", () => {
    it("calcula ingreso - gastado - comprometido", () => {
      expect(saldoDisponible(3000000, 230000, 1280000)).toBe(1490000);
    });

    it("puede ser negativo si gasto + comprometido > ingreso", () => {
      expect(saldoDisponible(1000000, 800000, 500000)).toBe(-300000);
    });

    it("con ingreso 0 devuelve negativo de gastos", () => {
      expect(saldoDisponible(0, 100000, 50000)).toBe(-150000);
    });
  });

  describe("porcentajeGasto", () => {
    it("calcula (gasto / ingreso) * 100", () => {
      expect(porcentajeGasto(1500000, 3000000)).toBe(50);
    });

    it("devuelve 0 si ingreso es 0 (evita división por cero)", () => {
      expect(porcentajeGasto(100000, 0)).toBe(0);
    });

    it("puede ser > 100 si gasto > ingreso", () => {
      expect(porcentajeGasto(3500000, 3000000)).toBeCloseTo(116.67, 1);
    });
  });

  describe("colorPorcentaje (semáforo)", () => {
    it("> 100 → rojo", () => {
      expect(colorPorcentaje(101)).toBe("rojo");
      expect(colorPorcentaje(150)).toBe("rojo");
    });

    it("> 80 y ≤ 100 → ambar", () => {
      expect(colorPorcentaje(81)).toBe("ambar");
      expect(colorPorcentaje(100)).toBe("ambar");
      expect(colorPorcentaje(90)).toBe("ambar");
    });

    it("≤ 80 → verde", () => {
      expect(colorPorcentaje(0)).toBe("verde");
      expect(colorPorcentaje(50)).toBe("verde");
      expect(colorPorcentaje(80)).toBe("verde");
    });
  });

  describe("ahorroDelMes", () => {
    it("ingreso - gasto realizado", () => {
      expect(ahorroDelMes(3000000, 230000)).toBe(2770000);
    });

    it("puede ser negativo si gasto > ingreso", () => {
      expect(ahorroDelMes(100000, 150000)).toBe(-50000);
    });
  });

  describe("totalesPorCategoria", () => {
    it("agrupa por categoría solo del tipo indicado (default: realizado)", () => {
      const result = totalesPorCategoria(mockExpenses);
      expect(result["Alimentación"]).toBe(200000); // 150000 + 50000
      expect(result["Entretenimiento"]).toBe(30000);
      expect(result["Transporte"]).toBeUndefined(); // es planificado
      expect(result["Vivienda/Arriendo"]).toBeUndefined(); // es planificado
    });

    it("permite filtrar por tipo 'planificado'", () => {
      const result = totalesPorCategoria(mockExpenses, "planificado");
      expect(result["Transporte"]).toBe(80000);
      expect(result["Vivienda/Arriendo"]).toBe(1200000);
      expect(result["Alimentación"]).toBeUndefined();
    });
  });

  describe("totalesPorCategoriaYTipo", () => {
    it("devuelve realizado y planificado por categoría", () => {
      const result = totalesPorCategoriaYTipo(mockExpenses);
      expect(result["Alimentación"]).toEqual({ realizado: 200000, planificado: 0 });
      expect(result["Transporte"]).toEqual({ realizado: 0, planificado: 80000 });
      expect(result["Vivienda/Arriendo"]).toEqual({ realizado: 0, planificado: 1200000 });
      expect(result["Entretenimiento"]).toEqual({ realizado: 30000, planificado: 0 });
    });
  });

  describe("gastosDelMes", () => {
    it("filtra por YYYY-MM del campo date", () => {
      const ene2026 = gastosDelMes(mockExpenses, 2026, 1);
      expect(ene2026).toHaveLength(4); // IDs 1,2,3,4
      expect(ene2026.every((e) => e.date.startsWith("2026-01"))).toBe(true);
    });

    it("devuelve array vacío si no hay gastos en ese mes", () => {
      expect(gastosDelMes(mockExpenses, 2026, 3)).toHaveLength(0);
    });

    it("no incluye gastos de otros meses", () => {
      const feb2026 = gastosDelMes(mockExpenses, 2026, 2);
      expect(feb2026).toHaveLength(1);
      expect(feb2026[0].id).toBe("5");
    });
  });

  // --- Módulo Vivienda VIS ---
  describe("totalPagadoVivienda", () => {
    it("suma amount de todos los pagos", () => {
      const payments = [{ amount: 2000000 }, { amount: 1500000 }, { amount: 500000 }];
      expect(totalPagadoVivienda(payments)).toBe(4000000);
    });

    it("devuelve 0 con array vacío", () => {
      expect(totalPagadoVivienda([])).toBe(0);
    });
  });

  describe("restanteVivienda", () => {
    it("propertyValue - totalPagado", () => {
      expect(restanteVivienda(500000000, 4000000)).toBe(496000000);
    });

    it("puede ser negativo (se pagó de más)", () => {
      expect(restanteVivienda(1000000, 1500000)).toBe(-500000);
    });
  });

  describe("porcentajeVivienda", () => {
    it("calcula (totalPagado / propertyValue) * 100", () => {
      expect(porcentajeVivienda(250000000, 500000000)).toBe(50);
    });

    it("devuelve 0 si propertyValue es 0", () => {
      expect(porcentajeVivienda(1000000, 0)).toBe(0);
    });

    it("puede ser > 100 (sobrepagos)", () => {
      expect(porcentajeVivienda(600000000, 500000000)).toBe(120);
    });
  });
});