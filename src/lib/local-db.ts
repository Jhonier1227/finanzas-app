import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Expense } from "@/types";

/**
 * Capa de persistencia local (IndexedDB) para modo offline.
 * - Fuente de verdad cuando el servidor no está disponible.
 * - Cola de sincronización (syncQueue) para operaciones pendientes.
 * - No persiste en localStorage (solo IndexedDB).
 */

// --- Tipos locales (mirror de tipos servidor + metadatos offline) ---

export interface LocalExpense extends Expense {
  /** Marca de tiempo local de última modificación (para resolución de conflictos). */
  updatedAt: number;
  /** Si está pendiente de sincronizar con el servidor. */
  pendingSync: boolean;
  /** ID temporal local (antes de que el servidor asigne el real). */
  localId?: string;
}

export interface LocalSalary {
  id: string;
  year: number;
  month: number;
  amount: number;
  updatedAt: number;
  pendingSync: boolean;
  localId?: string;
}

export interface LocalHousingConfig {
  propertyValue: number;
  updatedAt: number;
  pendingSync: boolean;
}

export interface LocalHousingPayment {
  id: string;
  date: string;
  amount: number;
  note: string;
  updatedAt: number;
  pendingSync: boolean;
  localId?: string;
}

export interface LocalHousingDocument {
  id: string;
  housingPaymentId: string; // puede ser localId temporal
  fileName: string;
  mimeType: string;
  size: number;
  data: string; // base64
  uploadedAt: number;
  pendingSync: boolean;
}

export type SyncOperationType = "create" | "update" | "delete";

export interface SyncQueueItem {
  id: string; // uuid local
  entity: "expense" | "salary" | "housingPayment" | "housingDocument" | "housingConfig";
  operation: SyncOperationType;
  payload: unknown; // datos a enviar
  localId?: string; // para referenciar entidad local antes de tener ID servidor
  createdAt: number;
  retries: number;
  /** Timestamp del servidor si ya se sincronizó (para deduplicación). */
  serverSyncedAt?: number;
}

// --- Esquema IndexedDB ---

interface FinanzasDB extends DBSchema {
  expenses: {
    key: string;
    value: LocalExpense;
    indexes: { "by-date": string; "by-month": string; "pending": string };
  };
  salaries: {
    key: string;
    value: LocalSalary;
    indexes: { "by-year-month": string; "pending": string };
  };
  housingConfig: {
    key: string;
    value: LocalHousingConfig;
  };
  housingPayments: {
    key: string;
    value: LocalHousingPayment;
    indexes: { "by-date": string; "pending": string };
  };
  housingDocuments: {
    key: string;
    value: LocalHousingDocument;
    indexes: { "by-payment": string; "pending": string };
  };
  syncQueue: {
    key: string;
    value: SyncQueueItem;
    indexes: { "by-entity": string; "by-created": number };
  };
}

// Mapa de tipos para helpers genéricos tipados
type StoreValueMap = {
  expenses: LocalExpense;
  salaries: LocalSalary;
  housingConfig: LocalHousingConfig;
  housingPayments: LocalHousingPayment;
  housingDocuments: LocalHousingDocument;
  syncQueue: SyncQueueItem;
};

type StoreName = keyof StoreValueMap;

const DB_NAME = "finanzas-app-offline";
const DB_VERSION = 1;

// Generador de IDs locales temporales
const generateLocalId = () => `local_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

// Singleton de la base de datos
let dbPromise: Promise<IDBPDatabase<FinanzasDB>> | null = null;

export function getLocalDB(): Promise<IDBPDatabase<FinanzasDB>> {
  if (!dbPromise) {
    dbPromise = openDB<FinanzasDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // expenses
        const expStore = db.createObjectStore("expenses", { keyPath: "id" });
        expStore.createIndex("by-date", "date");
        expStore.createIndex("by-month", "date"); // usamos date para filtrar por mes
        expStore.createIndex("pending", "pendingSync");

        // salaries
        const salStore = db.createObjectStore("salaries", { keyPath: "id" });
        salStore.createIndex("by-year-month", "id"); // key es `${year}-${month}`
        salStore.createIndex("pending", "pendingSync");

        // housingConfig
        db.createObjectStore("housingConfig", { keyPath: "id" });

        // housingPayments
        const hpStore = db.createObjectStore("housingPayments", { keyPath: "id" });
        hpStore.createIndex("by-date", "date");
        hpStore.createIndex("pending", "pendingSync");

        // housingDocuments
        const hdStore = db.createObjectStore("housingDocuments", { keyPath: "id" });
        hdStore.createIndex("by-payment", "housingPaymentId");
        hdStore.createIndex("pending", "pendingSync");

        // syncQueue
        const sqStore = db.createObjectStore("syncQueue", { keyPath: "id" });
        sqStore.createIndex("by-entity", "entity");
        sqStore.createIndex("by-created", "createdAt");
      },
    });
  }
  return dbPromise;
}

// --- Helpers genéricos tipados ---

async function getAll<K extends StoreName>(storeName: K): Promise<StoreValueMap[K][]> {
  const db = await getLocalDB();
  return db.getAll(storeName) as Promise<StoreValueMap[K][]>;
}

async function getByIndex<K extends StoreName>(
  storeName: K,
  indexName: string,
  key: IDBValidKey
): Promise<StoreValueMap[K][]> {
  const db = await getLocalDB();
  // idb types requieren index name específico por store; usamos cast seguro
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const typedDb = db as any;
  return typedDb.getAllFromIndex(storeName, indexName, key) as Promise<StoreValueMap[K][]>;
}

async function put<K extends StoreName>(storeName: K, value: StoreValueMap[K]): Promise<void> {
  const db = await getLocalDB();
  await db.put(storeName, value);
}

async function clear(storeName: StoreName): Promise<void> {
  const db = await getLocalDB();
  await db.clear(storeName);
}

// --- Expenses ---

export async function getLocalExpenses(): Promise<LocalExpense[]> {
  return getAll("expenses") as Promise<LocalExpense[]>;
}

export async function getLocalExpensesByMonth(
  year: number,
  month: number
): Promise<LocalExpense[]> {
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  return getByIndex("expenses", "by-month", prefix) as Promise<LocalExpense[]>;
}

export async function getLocalExpensesPending(): Promise<LocalExpense[]> {
  return getByIndex("expenses", "pending", "true") as Promise<LocalExpense[]>;
}

export async function putLocalExpense(
  expense: Omit<LocalExpense, "id" | "updatedAt" | "pendingSync"> & { id?: string }
): Promise<LocalExpense> {
  const now = Date.now();
  const localId = expense.id?.startsWith("local_") ? expense.id : generateLocalId();
  const localExpense: LocalExpense = {
    ...expense,
    id: localId,
    updatedAt: now,
    pendingSync: true,
    localId,
  };
  await put("expenses", localExpense);
  await enqueueSync({
    entity: "expense",
    operation: expense.id?.startsWith("local_") ? "update" : "create",
    payload: localExpense,
    localId,
  });
  return localExpense;
}

export async function updateLocalExpense(
  id: string,
  changes: Partial<LocalExpense>
): Promise<void> {
  const db = await getLocalDB();
  const existing = await db.get("expenses", id);
  if (!existing) return;
  const updated: LocalExpense = {
    ...existing,
    ...changes,
    updatedAt: Date.now(),
    pendingSync: true,
  };
  await db.put("expenses", updated);
  await enqueueSync({
    entity: "expense",
    operation: "update",
    payload: updated,
    localId: id,
  });
}

export async function deleteLocalExpense(id: string): Promise<void> {
  const db = await getLocalDB();
  const existing = await db.get("expenses", id);
  if (existing) {
    await db.delete("expenses", id);
    await enqueueSync({
      entity: "expense",
      operation: "delete",
      payload: { id },
      localId: id,
    });
  }
}

export async function markExpenseSynced(localId: string, serverId: string): Promise<void> {
  const db = await getLocalDB();
  const existing = await db.get("expenses", localId);
  if (existing) {
    // Reemplazar entrada local por la del servidor
    await db.delete("expenses", localId);
    const synced: LocalExpense = {
      ...existing,
      id: serverId,
      pendingSync: false,
      localId: undefined,
    };
    await db.put("expenses", synced);
  }
  // Marcar operaciones de cola como sincronizadas
  await markSyncItemsSynced("expense", localId, serverId);
}

// --- Salaries ---

export async function getLocalSalaries(): Promise<LocalSalary[]> {
  return getAll("salaries") as Promise<LocalSalary[]>;
}

export async function getLocalSalary(year: number, month: number): Promise<LocalSalary | undefined> {
  const db = await getLocalDB();
  return db.get("salaries", `${year}-${month}`);
}

export async function putLocalSalary(
  year: number,
  month: number,
  amount: number
): Promise<LocalSalary> {
  const key = `${year}-${month}`;
  const now = Date.now();
  const salary: LocalSalary = {
    id: key,
    year,
    month,
    amount,
    updatedAt: now,
    pendingSync: true,
  };
  await put("salaries", salary);
  await enqueueSync({
    entity: "salary",
    operation: "create",
    payload: salary,
    localId: key,
  });
  return salary;
}

export async function updateLocalSalary(year: number, month: number, amount: number): Promise<void> {
  const key = `${year}-${month}`;
  const db = await getLocalDB();
  const existing = await db.get("salaries", key);
  if (!existing) return;
  const updated: LocalSalary = { ...existing, amount, updatedAt: Date.now(), pendingSync: true };
  await db.put("salaries", updated);
  await enqueueSync({
    entity: "salary",
    operation: "update",
    payload: updated,
    localId: key,
  });
}

// --- Housing Config ---

export async function getLocalHousingConfig(): Promise<LocalHousingConfig | undefined> {
  const db = await getLocalDB();
  return db.get("housingConfig", "config");
}

export async function putLocalHousingConfig(propertyValue: number): Promise<LocalHousingConfig> {
  const now = Date.now();
  const config: LocalHousingConfig = { propertyValue, updatedAt: now, pendingSync: true };
  await put("housingConfig", config);
  await enqueueSync({
    entity: "housingConfig",
    operation: "update",
    payload: config,
    localId: "config",
  });
  return config;
}

// --- Housing Payments ---

export async function getLocalHousingPayments(): Promise<LocalHousingPayment[]> {
  return getAll("housingPayments") as Promise<LocalHousingPayment[]>;
}

export async function getLocalHousingPaymentsPending(): Promise<LocalHousingPayment[]> {
  return getByIndex("housingPayments", "pending", "true") as Promise<LocalHousingPayment[]>;
}

export async function putLocalHousingPayment(
  payment: Omit<LocalHousingPayment, "id" | "updatedAt" | "pendingSync"> & { id?: string }
): Promise<LocalHousingPayment> {
  const now = Date.now();
  const localId = payment.id?.startsWith("local_") ? payment.id : generateLocalId();
  const localPayment: LocalHousingPayment = {
    ...payment,
    id: localId,
    updatedAt: now,
    pendingSync: true,
    localId,
  };
  await put("housingPayments", localPayment);
  await enqueueSync({
    entity: "housingPayment",
    operation: payment.id?.startsWith("local_") ? "update" : "create",
    payload: localPayment,
    localId,
  });
  return localPayment;
}

export async function updateLocalHousingPayment(
  id: string,
  changes: Partial<LocalHousingPayment>
): Promise<void> {
  const db = await getLocalDB();
  const existing = await db.get("housingPayments", id);
  if (!existing) return;
  const updated: LocalHousingPayment = {
    ...existing,
    ...changes,
    updatedAt: Date.now(),
    pendingSync: true,
  };
  await db.put("housingPayments", updated);
  await enqueueSync({
    entity: "housingPayment",
    operation: "update",
    payload: updated,
    localId: id,
  });
}

export async function deleteLocalHousingPayment(id: string): Promise<void> {
  const db = await getLocalDB();
  const existing = await db.get("housingPayments", id);
  if (existing) {
    await db.delete("housingPayments", id);
    await enqueueSync({
      entity: "housingPayment",
      operation: "delete",
      payload: { id },
      localId: id,
    });
  }
}

export async function markHousingPaymentSynced(localId: string, serverId: string): Promise<void> {
  const db = await getLocalDB();
  const existing = await db.get("housingPayments", localId);
  if (existing) {
    await db.delete("housingPayments", localId);
    const synced: LocalHousingPayment = {
      ...existing,
      id: serverId,
      pendingSync: false,
      localId: undefined,
    };
    await db.put("housingPayments", synced);
  }
  await markSyncItemsSynced("housingPayment", localId, serverId);
}

// --- Housing Documents ---

export async function getLocalHousingDocuments(
  housingPaymentId: string
): Promise<LocalHousingDocument[]> {
  return getByIndex("housingDocuments", "by-payment", housingPaymentId) as Promise<LocalHousingDocument[]>;
}

export async function getLocalHousingDocumentsPending(): Promise<LocalHousingDocument[]> {
  return getByIndex("housingDocuments", "pending", "true") as Promise<LocalHousingDocument[]>;
}

export async function putLocalHousingDocument(
  doc: Omit<LocalHousingDocument, "id" | "uploadedAt" | "pendingSync"> & { id?: string }
): Promise<LocalHousingDocument> {
  const now = Date.now();
  const localId = doc.id?.startsWith("local_") ? doc.id : generateLocalId();
  const localDoc: LocalHousingDocument = {
    ...doc,
    id: localId,
    uploadedAt: now,
    pendingSync: true,
  };
  await put("housingDocuments", localDoc);
  await enqueueSync({
    entity: "housingDocument",
    operation: doc.id?.startsWith("local_") ? "update" : "create",
    payload: localDoc,
    localId,
  });
  return localDoc;
}

export async function deleteLocalHousingDocument(id: string): Promise<void> {
  const db = await getLocalDB();
  const existing = await db.get("housingDocuments", id);
  if (existing) {
    await db.delete("housingDocuments", id);
    await enqueueSync({
      entity: "housingDocument",
      operation: "delete",
      payload: { id },
      localId: id,
    });
  }
}

// --- Sync Queue ---

async function enqueueSync(item: Omit<SyncQueueItem, "id" | "createdAt" | "retries">): Promise<void> {
  const queueItem: SyncQueueItem = {
    ...item,
    id: generateLocalId(),
    createdAt: Date.now(),
    retries: 0,
  };
  await put("syncQueue", queueItem);
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  const db = await getLocalDB();
  return db.getAllFromIndex("syncQueue", "by-created");
}

export async function getPendingSyncItems(): Promise<SyncQueueItem[]> {
  const all = await getSyncQueue();
  return all.filter((item) => !item.serverSyncedAt);
}

export async function markSyncItemsSynced(
  entity: SyncQueueItem["entity"],
  localId: string,
  serverId?: string
): Promise<void> {
  const db = await getLocalDB();
  const items = await db.getAllFromIndex("syncQueue", "by-entity", entity);
  for (const item of items) {
    if (item.localId === localId && !item.serverSyncedAt) {
      item.serverSyncedAt = Date.now();
      if (serverId && item.payload && typeof item.payload === "object" && "id" in item.payload) {
        (item.payload as Record<string, unknown>).id = serverId;
      }
      await db.put("syncQueue", item);
    }
  }
}

export async function removeSyncedItems(): Promise<void> {
  const db = await getLocalDB();
  const items = await db.getAll("syncQueue");
  for (const item of items) {
    if (item.serverSyncedAt) {
      await db.delete("syncQueue", item.id);
    }
  }
}

export async function incrementSyncRetry(id: string): Promise<void> {
  const db = await getLocalDB();
  const item = await db.get("syncQueue", id);
  if (item) {
    item.retries += 1;
    await db.put("syncQueue", item);
  }
}

export async function clearSyncQueue(): Promise<void> {
  await clear("syncQueue");
}

// --- Utilidades ---

export async function clearAllLocalData(): Promise<void> {
  const db = await getLocalDB();
  await Promise.all([
    db.clear("expenses"),
    db.clear("salaries"),
    db.clear("housingConfig"),
    db.clear("housingPayments"),
    db.clear("housingDocuments"),
    db.clear("syncQueue"),
  ]);
}

export async function getPendingCount(): Promise<number> {
  const items = await getPendingSyncItems();
  return items.length;
}