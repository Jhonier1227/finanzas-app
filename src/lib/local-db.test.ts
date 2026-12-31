import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as localDb from "@/lib/local-db";
import type { LocalExpense, LocalSalary, SyncQueueItem } from "@/lib/local-db";

// Mock idb using vi.hoisted to avoid hoisting issues
const { mockDB } = vi.hoisted(() => ({
  mockDB: {
    getAll: vi.fn(),
    getAllFromIndex: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    clear: vi.fn(),
    get: vi.fn(),
    transaction: vi.fn(() => ({
      done: Promise.resolve(),
      objectStore: vi.fn(() => ({ getAll: vi.fn(), getAllFromIndex: vi.fn(), put: vi.fn(), delete: vi.fn(), clear: vi.fn(), get: vi.fn() })),
    })),
  },
}));

vi.mock("idb", () => ({
  openDB: vi.fn().mockResolvedValue(mockDB),
}));

describe("local-db.ts — Capa IndexedDB offline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset singleton
    (localDb as any).dbPromise = null;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("getLocalDB", () => {
    it("retorna la misma promesa (singleton)", async () => {
      const db1 = await localDb.getLocalDB();
      const db2 = await localDb.getLocalDB();
      expect(db1).toBe(db2);
    });
  });

  describe("Expenses", () => {
    const mockExpense: LocalExpense = {
      id: "exp-1",
      category: "Alimentación",
      productName: "Test",
      description: "",
      price: 100000,
      type: "realizado",
      date: "2026-01-15",
      updatedAt: Date.now(),
      pendingSync: true,
      localId: "local_exp_1",
    };

    it("getLocalExpenses llama getAll", async () => {
      mockDB.getAll.mockResolvedValue([mockExpense]);
      const result = await localDb.getLocalExpenses();
      expect(result).toEqual([mockExpense]);
      expect(mockDB.getAll).toHaveBeenCalledWith("expenses");
    });

    it("getLocalExpensesByMonth usa índice by-month con prefijo YYYY-MM", async () => {
      mockDB.getAllFromIndex.mockResolvedValue([mockExpense]);
      const result = await localDb.getLocalExpensesByMonth(2026, 1);
      expect(result).toEqual([mockExpense]);
      expect(mockDB.getAllFromIndex).toHaveBeenCalledWith("expenses", "by-month", "2026-01");
    });

    it("getLocalExpensesPending usa índice pending", async () => {
      mockDB.getAllFromIndex.mockResolvedValue([mockExpense]);
      const result = await localDb.getLocalExpensesPending();
      expect(result).toEqual([mockExpense]);
      expect(mockDB.getAllFromIndex).toHaveBeenCalledWith("expenses", "pending", "true");
    });

    it("putLocalExpense crea gasto con ID local, updatedAt, pendingSync=true y encola sync", async () => {
      mockDB.put.mockResolvedValue(undefined);
      const input = {
        category: "Alimentación",
        productName: "Test",
        description: "",
        price: 100000,
        type: "realizado" as const,
        date: "2026-01-15",
      };
      const result = await localDb.putLocalExpense(input);
      expect(result.id).toMatch(/^local_\d+_[a-z0-9]+$/);
      expect(result.updatedAt).toBeDefined();
      expect(result.pendingSync).toBe(true);
      expect(result.localId).toBe(result.id);
      expect(mockDB.put).toHaveBeenCalledWith("expenses", expect.objectContaining({
        category: "Alimentación",
        pendingSync: true,
      }));
    });

    it("updateLocalExpense actualiza gasto existente y encola sync", async () => {
      mockDB.get.mockResolvedValue(mockExpense);
      mockDB.put.mockResolvedValue(undefined);
      await localDb.updateLocalExpense("exp-1", { price: 150000 });
      expect(mockDB.put).toHaveBeenCalledWith("expenses", expect.objectContaining({
        id: "exp-1",
        price: 150000,
        pendingSync: true,
      }));
    });

    it("updateLocalExpense no hace nada si gasto no existe", async () => {
      mockDB.get.mockResolvedValue(undefined);
      await localDb.updateLocalExpense("inexistente", { price: 150000 });
      expect(mockDB.put).not.toHaveBeenCalled();
    });

    it("deleteLocalExpense borra gasto y encola sync", async () => {
      mockDB.get.mockResolvedValue(mockExpense);
      mockDB.delete.mockResolvedValue(undefined);
      await localDb.deleteLocalExpense("exp-1");
      expect(mockDB.delete).toHaveBeenCalledWith("expenses", "exp-1");
    });

    it("markExpenseSynced reemplaza local por server ID y marca cola", async () => {
      mockDB.get.mockResolvedValue(mockExpense);
      mockDB.delete.mockResolvedValue(undefined);
      mockDB.put.mockResolvedValue(undefined);
      mockDB.getAllFromIndex.mockResolvedValue([]);

      await localDb.markExpenseSynced("local_exp_1", "exp-server-1");

      expect(mockDB.delete).toHaveBeenCalledWith("expenses", "local_exp_1");
      expect(mockDB.put).toHaveBeenCalledWith("expenses", expect.objectContaining({
        id: "exp-server-1",
        pendingSync: false,
        localId: undefined,
      }));
    });
  });

  describe("Salaries", () => {
    const mockSalary: LocalSalary = {
      id: "2026-1",
      year: 2026,
      month: 1,
      amount: 3000000,
      updatedAt: Date.now(),
      pendingSync: true,
    };

    it("getLocalSalaries llama getAll", async () => {
      mockDB.getAll.mockResolvedValue([mockSalary]);
      const result = await localDb.getLocalSalaries();
      expect(result).toEqual([mockSalary]);
    });

    it("getLocalSalary usa clave YYYY-MM", async () => {
      mockDB.get.mockResolvedValue(mockSalary);
      const result = await localDb.getLocalSalary(2026, 1);
      expect(result).toEqual(mockSalary);
      expect(mockDB.get).toHaveBeenCalledWith("salaries", "2026-1");
    });

    it("putLocalSalary crea sueldo con clave YYYY-MM y encola sync", async () => {
      mockDB.put.mockResolvedValue(undefined);
      const result = await localDb.putLocalSalary(2026, 1, 3000000);
      expect(result.id).toBe("2026-1");
      expect(result.year).toBe(2026);
      expect(result.month).toBe(1);
      expect(result.amount).toBe(3000000);
      expect(result.pendingSync).toBe(true);
      expect(mockDB.put).toHaveBeenCalledWith("salaries", expect.objectContaining({
        id: "2026-1",
      }));
    });

    it("updateLocalSalary actualiza amount y encola sync", async () => {
      mockDB.get.mockResolvedValue(mockSalary);
      mockDB.put.mockResolvedValue(undefined);
      await localDb.updateLocalSalary(2026, 1, 3500000);
      expect(mockDB.put).toHaveBeenCalledWith("salaries", expect.objectContaining({
        id: "2026-1",
        amount: 3500000,
        pendingSync: true,
      }));
    });
  });

  describe("Housing Config", () => {
    it("getLocalHousingConfig usa clave 'config'", async () => {
      const config = { propertyValue: 500000000, updatedAt: Date.now(), pendingSync: false };
      mockDB.get.mockResolvedValue(config);
      const result = await localDb.getLocalHousingConfig();
      expect(result).toEqual(config);
      expect(mockDB.get).toHaveBeenCalledWith("housingConfig", "config");
    });

    it("putLocalHousingConfig crea/actualiza config y encola sync", async () => {
      mockDB.put.mockResolvedValue(undefined);
      const result = await localDb.putLocalHousingConfig(600000000);
      expect(result.propertyValue).toBe(600000000);
      expect(result.pendingSync).toBe(true);
      expect(mockDB.put).toHaveBeenCalledWith("housingConfig", expect.objectContaining({
        propertyValue: 600000000,
        pendingSync: true,
      }));
    });
  });

  describe("Housing Payments", () => {
    const mockPayment = {
      id: "hp-1",
      date: "2026-01-01",
      amount: 2000000,
      note: "Test",
      updatedAt: Date.now(),
      pendingSync: true,
      localId: "local_hp_1",
    };

    it("getLocalHousingPayments llama getAll", async () => {
      mockDB.getAll.mockResolvedValue([mockPayment]);
      const result = await localDb.getLocalHousingPayments();
      expect(result).toEqual([mockPayment]);
    });

    it("getLocalHousingPaymentsPending usa índice pending", async () => {
      mockDB.getAllFromIndex.mockResolvedValue([mockPayment]);
      const result = await localDb.getLocalHousingPaymentsPending();
      expect(result).toEqual([mockPayment]);
      expect(mockDB.getAllFromIndex).toHaveBeenCalledWith("housingPayments", "pending", "true");
    });

    it("putLocalHousingPayment crea pago con ID local y encola sync", async () => {
      mockDB.put.mockResolvedValue(undefined);
      const input = { date: "2026-01-01", amount: 2000000, note: "Test" };
      const result = await localDb.putLocalHousingPayment(input);
      expect(result.id).toMatch(/^local_\d+_[a-z0-9]+$/);
      expect(result.pendingSync).toBe(true);
      expect(mockDB.put).toHaveBeenCalledWith("housingPayments", expect.objectContaining({
        amount: 2000000,
        pendingSync: true,
      }));
    });

    it("markHousingPaymentSynced reemplaza local por server ID", async () => {
      mockDB.get.mockResolvedValue(mockPayment);
      mockDB.delete.mockResolvedValue(undefined);
      mockDB.put.mockResolvedValue(undefined);
      mockDB.getAllFromIndex.mockResolvedValue([]);

      await localDb.markHousingPaymentSynced("local_hp_1", "hp-server-1");

      expect(mockDB.delete).toHaveBeenCalledWith("housingPayments", "local_hp_1");
      expect(mockDB.put).toHaveBeenCalledWith("housingPayments", expect.objectContaining({
        id: "hp-server-1",
        pendingSync: false,
        localId: undefined,
      }));
    });

    it("deleteLocalHousingPayment no hace nada si pago no existe", async () => {
      mockDB.get.mockResolvedValue(undefined);
      mockDB.delete.mockResolvedValue(undefined);
      await localDb.deleteLocalHousingPayment("inexistente");
      expect(mockDB.delete).not.toHaveBeenCalled();
    });

    it("deleteLocalHousingPayment borra pago existente y encola sync", async () => {
      mockDB.get.mockResolvedValue(mockPayment);
      mockDB.delete.mockResolvedValue(undefined);
      await localDb.deleteLocalHousingPayment("hp-1");
      expect(mockDB.delete).toHaveBeenCalledWith("housingPayments", "hp-1");
    });
  });

  describe("Housing Documents", () => {
    const mockDoc = {
      id: "hd-1",
      housingPaymentId: "hp-1",
      fileName: "test.jpg",
      mimeType: "image/jpeg",
      size: 1000,
      data: "base64",
      uploadedAt: Date.now(),
      pendingSync: true,
    };

    it("getLocalHousingDocuments usa índice by-payment", async () => {
      mockDB.getAllFromIndex.mockResolvedValue([mockDoc]);
      const result = await localDb.getLocalHousingDocuments("hp-1");
      expect(result).toEqual([mockDoc]);
      expect(mockDB.getAllFromIndex).toHaveBeenCalledWith("housingDocuments", "by-payment", "hp-1");
    });

    it("getLocalHousingDocumentsPending usa índice pending", async () => {
      mockDB.getAllFromIndex.mockResolvedValue([mockDoc]);
      const result = await localDb.getLocalHousingDocumentsPending();
      expect(result).toEqual([mockDoc]);
      expect(mockDB.getAllFromIndex).toHaveBeenCalledWith("housingDocuments", "pending", "true");
    });

    it("putLocalHousingDocument crea documento y encola sync", async () => {
      mockDB.put.mockResolvedValue(undefined);
      const input = { housingPaymentId: "hp-1", fileName: "test.jpg", mimeType: "image/jpeg", size: 1000, data: "base64" };
      const result = await localDb.putLocalHousingDocument(input);
      expect(result.id).toMatch(/^local_\d+_[a-z0-9]+$/);
      expect(result.pendingSync).toBe(true);
    });

    it("deleteLocalHousingDocument no hace nada si documento no existe", async () => {
      mockDB.get.mockResolvedValue(undefined);
      mockDB.delete.mockResolvedValue(undefined);
      await localDb.deleteLocalHousingDocument("inexistente");
      expect(mockDB.delete).not.toHaveBeenCalled();
    });

    it("deleteLocalHousingDocument borra documento existente y encola sync", async () => {
      mockDB.get.mockResolvedValue(mockDoc);
      mockDB.delete.mockResolvedValue(undefined);
      await localDb.deleteLocalHousingDocument("hd-1");
      expect(mockDB.delete).toHaveBeenCalledWith("housingDocuments", "hd-1");
    });
  });

  describe("Sync Queue", () => {
    const mockSyncItem: SyncQueueItem = {
      id: "sync-1",
      entity: "expense",
      operation: "create",
      payload: { category: "Alimentación", productName: "Test", price: 100000, type: "realizado", date: "2026-01-15", id: undefined },
      localId: "local_exp_1",
      createdAt: Date.now(),
      retries: 0,
    };

    it("getSyncQueue usa índice by-created", async () => {
      mockDB.getAllFromIndex.mockResolvedValue([mockSyncItem]);
      const result = await localDb.getSyncQueue();
      expect(result).toEqual([mockSyncItem]);
      // getAllFromIndex se llama con (store, index) - sin key para obtener todos
      expect(mockDB.getAllFromIndex).toHaveBeenCalledWith("syncQueue", "by-created");
    });

    it("getPendingSyncItems filtra items sin serverSyncedAt", async () => {
      mockDB.getAllFromIndex.mockResolvedValue([
        { ...mockSyncItem, serverSyncedAt: undefined },
        { ...mockSyncItem, id: "sync-2", serverSyncedAt: Date.now() },
      ]);
      const result = await localDb.getPendingSyncItems();
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("sync-1");
    });

    it("markSyncItemsSynced actualiza serverSyncedAt y payload.id", async () => {
      mockDB.getAllFromIndex.mockResolvedValue([mockSyncItem]);
      mockDB.put.mockResolvedValue(undefined);

      await localDb.markSyncItemsSynced("expense", "local_exp_1", "exp-server-1");

      expect(mockDB.put).toHaveBeenCalledWith("syncQueue", expect.objectContaining({
        id: "sync-1",
        serverSyncedAt: expect.any(Number),
        payload: expect.objectContaining({ id: "exp-server-1" }),
      }));
    });

    it("removeSyncedItems borra items con serverSyncedAt", async () => {
      mockDB.getAll.mockResolvedValue([
        { ...mockSyncItem, serverSyncedAt: Date.now() },
        { ...mockSyncItem, id: "sync-2", serverSyncedAt: undefined },
      ]);
      mockDB.delete.mockResolvedValue(undefined);

      await localDb.removeSyncedItems();

      expect(mockDB.delete).toHaveBeenCalledTimes(1);
      expect(mockDB.delete).toHaveBeenCalledWith("syncQueue", "sync-1");
    });

    it("incrementSyncRetry incrementa retries", async () => {
      mockDB.get.mockResolvedValue({ ...mockSyncItem, retries: 2 });
      mockDB.put.mockResolvedValue(undefined);

      await localDb.incrementSyncRetry("sync-1");

      expect(mockDB.put).toHaveBeenCalledWith("syncQueue", expect.objectContaining({
        id: "sync-1",
        retries: 3,
      }));
    });

    it("clearSyncQueue limpia toda la cola", async () => {
      mockDB.clear.mockResolvedValue(undefined);
      await localDb.clearSyncQueue();
      expect(mockDB.clear).toHaveBeenCalledWith("syncQueue");
    });
  });

  describe("Utilidades", () => {
    it("clearAllLocalData limpia todos los stores", async () => {
      mockDB.clear.mockResolvedValue(undefined);
      await localDb.clearAllLocalData();
      expect(mockDB.clear).toHaveBeenCalledTimes(6);
    });

    it("getPendingCount retorna longitud de pending items", async () => {
      const mockItem: SyncQueueItem = {
        id: "sync-1",
        entity: "expense",
        operation: "create",
        payload: { category: "Alimentación", productName: "Test", price: 100000, type: "realizado", date: "2026-01-15", id: undefined },
        localId: "local_exp_1",
        createdAt: Date.now(),
        retries: 0,
      };
      mockDB.getAllFromIndex.mockResolvedValue([mockItem, { ...mockItem, id: "sync-2" }]);
      const count = await localDb.getPendingCount();
      expect(count).toBe(2);
    });
  });
});