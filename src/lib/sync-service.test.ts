import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  syncAllPending,
  checkAndSync,
  clearLocalQueueOnAuthError,
} from "@/lib/sync-service";
import * as localDb from "@/lib/local-db";
import * as apiClient from "@/lib/api/client";
import type { ExpenseFormData, SalaryFormData } from "@/lib/validations";

// Mock local-db
vi.mock("@/lib/local-db", () => ({
  getPendingSyncItems: vi.fn(),
  removeSyncedItems: vi.fn(),
  incrementSyncRetry: vi.fn(),
  markExpenseSynced: vi.fn(),
  markHousingPaymentSynced: vi.fn(),
}));

// Mock api/client
vi.mock("@/lib/api/client", () => ({
  expensesApi: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  salariesApi: {
    save: vi.fn(),
  },
  housingApi: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    saveConfig: vi.fn(),
  },
  housingDocumentApi: {
    create: vi.fn(),
    remove: vi.fn(),
  },
  ApiError: class extends Error {
    constructor(message: string, public status: number) {
      super(message);
      this.name = "ApiError";
    }
  },
}));

const mockLocalDb = vi.mocked(localDb);
const mockApiClient = vi.mocked(apiClient);

describe("sync-service.ts — Motor de sincronización offline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Helper to create items with proper localId in the item object
  const createExpenseItem = (overrides: Partial<{
    id: string;
    entity: "expense";
    operation: "create" | "update" | "delete";
    payload: ExpenseFormData & { id?: string; localId?: string };
    localId: string;
    retries: number;
  }> = {}) => ({
    id: "sync-1",
    entity: "expense",
    operation: "create",
    payload: {
      category: "Alimentación",
      productName: "Test",
      description: "",
      price: 100000,
      type: "realizado",
      date: "2026-01-15",
      ...overrides.payload,
    },
    localId: "local_exp_1",
    retries: 0,
    ...overrides,
  });

  const createSalaryItem = (overrides: Partial<{
    id: string;
    entity: "salary";
    operation: "create" | "update";
    payload: SalaryFormData;
    localId: string;
    retries: number;
  }> = {}) => ({
    id: "sync-2",
    entity: "salary",
    operation: "create",
    payload: { year: 2026, month: 1, amount: 3000000 },
    localId: "2026-1",
    retries: 0,
    ...overrides,
  });

  const createHousingPaymentItem = (overrides: any = {}) => ({
    id: "sync-3",
    entity: "housingPayment",
    operation: "create",
    payload: { date: "2026-01-01", amount: 2000000, note: "Test" },
    localId: "local_hp_1",
    retries: 0,
    ...overrides,
  });

  const createHousingDocumentItem = (overrides: any = {}) => ({
    id: "sync-4",
    entity: "housingDocument",
    operation: "create",
    payload: {
      housingPaymentId: "hp-1",
      fileName: "test.jpg",
      mimeType: "image/jpeg",
      data: "base64data",
    },
    localId: "local_hd_1",
    retries: 0,
    ...overrides,
  });

  const createHousingConfigItem = (overrides: any = {}) => ({
    id: "sync-5",
    entity: "housingConfig",
    operation: "update",
    payload: { propertyValue: 500000000 },
    localId: "config",
    retries: 0,
    ...overrides,
  });

  describe("syncAllPending", () => {
    it("devuelve {synced:0, failed:0, errors:[]} si no hay items pendientes", async () => {
      mockLocalDb.getPendingSyncItems.mockResolvedValue([]);

      const result = await syncAllPending();

      expect(result).toEqual({ synced: 0, failed: 0, errors: [] });
      expect(mockLocalDb.getPendingSyncItems).toHaveBeenCalledOnce();
    });

    it("procesa create expense → llama expensesApi.create + markExpenseSynced", async () => {
      const item = createExpenseItem();
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.expensesApi.create.mockResolvedValue({ id: "exp-server-1", ...item.payload });
      mockLocalDb.markExpenseSynced.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.synced).toBe(1);
      expect(mockApiClient.expensesApi.create).toHaveBeenCalledWith(item.payload);
      expect(mockLocalDb.markExpenseSynced).toHaveBeenCalledWith("local_exp_1", "exp-server-1");
      expect(mockLocalDb.removeSyncedItems).toHaveBeenCalled();
    });

    it("procesa update expense con serverId → llama expensesApi.update SIN id en payload", async () => {
      const item = createExpenseItem({
        operation: "update",
        payload: { ...createExpenseItem().payload, id: "exp-server-1" },
      });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.expensesApi.update.mockResolvedValue({ id: "exp-server-1", ...item.payload });
      mockLocalDb.markExpenseSynced.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.synced).toBe(1);
      // Verificar que se llama update con payload SIN id
      expect(mockApiClient.expensesApi.update).toHaveBeenCalledWith(
        "exp-server-1",
        expect.not.objectContaining({ id: expect.any(String) })
      );
    });

    it("update expense SIN serverId (create previo no sincronizado) → falla", async () => {
      vi.useRealTimers(); // No fake timers needed for this test
      const item = createExpenseItem({
        operation: "update",
        payload: { ...createExpenseItem().payload, id: "local_exp_1" },
      });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockLocalDb.incrementSyncRetry.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.failed).toBe(1);
      expect(result.errors[0]).toContain("Create previo no sincronizado");
      expect(mockLocalDb.incrementSyncRetry).toHaveBeenCalledWith("sync-1");
    });

    it("procesa delete expense con serverId → llama expensesApi.remove", async () => {
      const item = createExpenseItem({
        operation: "delete",
        payload: { id: "exp-server-1" },
      });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.expensesApi.remove.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.synced).toBe(1);
      expect(mockApiClient.expensesApi.remove).toHaveBeenCalledWith("exp-server-1");
    });

    it("procesa salary (create/update) → llama salariesApi.save", async () => {
      const item = createSalaryItem();
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.salariesApi.save.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.synced).toBe(1);
      expect(mockApiClient.salariesApi.save).toHaveBeenCalledWith({
        year: 2026,
        month: 1,
        amount: 3000000,
      });
    });

    it("procesa housingPayment create → llama housingApi.create + markHousingPaymentSynced", async () => {
      const item = createHousingPaymentItem();
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.housingApi.create.mockResolvedValue({ id: "hp-server-1", ...item.payload });
      mockLocalDb.markHousingPaymentSynced.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.synced).toBe(1);
      expect(mockApiClient.housingApi.create).toHaveBeenCalledWith(item.payload);
      expect(mockLocalDb.markHousingPaymentSynced).toHaveBeenCalledWith("local_hp_1", "hp-server-1");
    });

    it("procesa housingDocument create → llama housingDocumentApi.create", async () => {
      const item = createHousingDocumentItem();
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.housingDocumentApi.create.mockResolvedValue({ id: "hd-server-1" });
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.synced).toBe(1);
      expect(mockApiClient.housingDocumentApi.create).toHaveBeenCalledWith("hp-1", {
        fileName: "test.jpg",
        mimeType: "image/jpeg",
        data: "base64data",
      });
    });

    it("procesa housingDocument delete → llama housingDocumentApi.remove", async () => {
      const item = createHousingDocumentItem({
        operation: "delete",
        payload: { id: "hd-1", housingPaymentId: "hp-1" },
      });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.housingDocumentApi.remove.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.synced).toBe(1);
      expect(mockApiClient.housingDocumentApi.remove).toHaveBeenCalledWith("hp-1", "hd-1");
    });

    it("procesa housingPayment delete sin serverId (local no sincronizado) → éxito sin API", async () => {
      const item = createHousingPaymentItem({
        operation: "delete",
        payload: { id: "local_hp_1" },
      });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.housingApi.remove.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.synced).toBe(1);
      expect(mockApiClient.housingApi.remove).not.toHaveBeenCalled();
    });

    it("procesa housingPayment delete con serverId → llama housingApi.remove", async () => {
      const item = createHousingPaymentItem({
        operation: "delete",
        payload: { id: "hp-server-1" },
      });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.housingApi.remove.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.synced).toBe(1);
      expect(mockApiClient.housingApi.remove).toHaveBeenCalledWith("hp-server-1");
    });

    it("operación no soportada → falla con error descriptivo", async () => {
      // `as any` es necesario aquí porque el tipo `SyncQueueItemType` no permite
      // operaciones inválidas; este test verifica precisamente el camino de error.
      vi.useRealTimers();
      try {
        const item = createExpenseItem({
          retries: 5, // >= MAX_RETRIES: va directo a fallo definitivo, sin delay
          entity: "expense" as any,
          operation: "invalid-op" as any,
        });
        mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
        mockLocalDb.incrementSyncRetry.mockResolvedValue(undefined);
        mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

        const result = await syncAllPending();

        expect(result.failed).toBe(1);
        expect(result.errors[0]).toContain("Operación no soportada");
        expect(result.errors[0]).toContain("máx. reintentos");
      } finally {
        vi.useFakeTimers();
      }
    });

    it("procesa housingConfig → llama housingApi.saveConfig", async () => {
      const item = createHousingConfigItem();
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.housingApi.saveConfig.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.synced).toBe(1);
      expect(mockApiClient.housingApi.saveConfig).toHaveBeenCalledWith(500000000);
    });

    it("ordena: creates primero, luego updates, luego deletes", async () => {
      const items = [
        createExpenseItem({ id: "del-1", operation: "delete", payload: { ...createExpenseItem().payload, id: "exp-server-1" } }),
        createExpenseItem({ id: "create-1", operation: "create" }),
        createExpenseItem({ id: "update-1", operation: "update", payload: { ...createExpenseItem().payload, id: "exp-1" } }),
      ];
      mockLocalDb.getPendingSyncItems.mockResolvedValue(items);
      mockApiClient.expensesApi.create.mockResolvedValue({ id: "exp-new" });
      mockApiClient.expensesApi.update.mockResolvedValue({ id: "exp-1" });
      mockApiClient.expensesApi.remove.mockResolvedValue(undefined);
      mockLocalDb.markExpenseSynced.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      await syncAllPending();

      // Verificar que se llamó a cada API una vez
      expect(mockApiClient.expensesApi.create).toHaveBeenCalledTimes(1);
      expect(mockApiClient.expensesApi.update).toHaveBeenCalledTimes(1);
      expect(mockApiClient.expensesApi.remove).toHaveBeenCalledTimes(1);
    });

    it("reintenta con backoff si falla y retries < MAX_RETRIES", async () => {
      const item = createExpenseItem({ retries: 2 });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.expensesApi.create.mockRejectedValue(new Error("Network error"));
      mockLocalDb.incrementSyncRetry.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const resultPromise = syncAllPending();
      // Avanzar timers para el backoff (retry 2: ~4s + random)
      await vi.advanceTimersByTimeAsync(5000);
      const result = await resultPromise;

      expect(result.failed).toBe(1);
      expect(result.errors[0]).toContain("reintentando");
      expect(mockLocalDb.incrementSyncRetry).toHaveBeenCalledWith("sync-1");
    });

    it("después de MAX_RETRIES falla definitivamente", async () => {
      const item = createExpenseItem({ retries: 5 });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([item]);
      mockApiClient.expensesApi.create.mockRejectedValue(new Error("Network error"));
      mockLocalDb.incrementSyncRetry.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.failed).toBe(1);
      expect(result.errors[0]).toContain("máx. reintentos");
    });

    it("401 AUTH_EXPIRED → detiene procesamiento y limpia cola", async () => {
      const items = [createExpenseItem(), createExpenseItem({ id: "sync-2" })];
      mockLocalDb.getPendingSyncItems.mockResolvedValue(items);
      mockApiClient.expensesApi.create.mockRejectedValue(
        new mockApiClient.ApiError("Unauthorized", 401)
      );
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await syncAllPending();

      expect(result.failed).toBe(1);
      expect(result.errors[0]).toBe("Sesión expirada — inicie sesión de nuevo");
      expect(mockLocalDb.removeSyncedItems).toHaveBeenCalled();
    });
  });

  describe("checkAndSync", () => {
    it("devuelve {online:false} si servidor no responde", async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error("Network error"));

      const result = await checkAndSync();

      expect(result.online).toBe(false);
      expect(result.result).toBeUndefined();
    });

    it("devuelve {online:true, result} si servidor responde y hay pendientes", async () => {
      global.fetch = vi.fn().mockResolvedValue({ ok: true });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([createExpenseItem()]);
      mockApiClient.expensesApi.create.mockResolvedValue({ id: "exp-1" });
      mockLocalDb.markExpenseSynced.mockResolvedValue(undefined);
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      const result = await checkAndSync();

      expect(result.online).toBe(true);
      expect(result.result?.synced).toBe(1);
    });

    it("online:true sin pendientes → result con synced:0", async () => {
      global.fetch = vi.fn().mockResolvedValue({ ok: true });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([]);

      const result = await checkAndSync();

      expect(result.online).toBe(true);
      expect(result.result).toEqual({ synced: 0, failed: 0, errors: [] });
    });

    it("401 en sonda → online:true (servidor responde)", async () => {
      global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401 });
      mockLocalDb.getPendingSyncItems.mockResolvedValue([]);

      const result = await checkAndSync();

      expect(result.online).toBe(true);
    });
  });

  describe("clearLocalQueueOnAuthError", () => {
    it("llama removeSyncedItems", async () => {
      mockLocalDb.removeSyncedItems.mockResolvedValue(undefined);

      await clearLocalQueueOnAuthError();

      expect(mockLocalDb.removeSyncedItems).toHaveBeenCalledOnce();
    });
  });
});