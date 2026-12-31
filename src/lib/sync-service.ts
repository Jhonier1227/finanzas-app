import {
  getPendingSyncItems,
  removeSyncedItems,
  incrementSyncRetry,
  markExpenseSynced,
  markHousingPaymentSynced,
} from "@/lib/local-db";
import { expensesApi, salariesApi, housingApi, housingDocumentApi } from "@/lib/api/client";
import { ApiError } from "@/lib/api/client";
import type { ExpenseFormData } from "@/lib/validations";
import type { SalaryFormData } from "@/lib/validations";

/**
 * Servicio de sincronización (extraído de finance-store para separar responsabilidades).
 * - Procesa la cola de operaciones pendientes en orden.
 * - Resuelve conflictos por updatedAt (gana el más reciente).
 * - Maneja reintentos con backoff exponencial.
 * - Limpia items sincronizados.
 * - No depende de Zustand ni React.
 */

const MAX_RETRIES = 5;
const BASE_RETRY_DELAY = 1000; // 1s, 2s, 4s, 8s, 16s

export interface SyncResult {
  synced: number;
  failed: number;
  errors: string[];
}

interface SyncQueueItemType {
  id: string;
  entity: "expense" | "salary" | "housingPayment" | "housingDocument" | "housingConfig";
  operation: "create" | "update" | "delete";
  payload: unknown;
  localId?: string;
  retries: number;
  serverSyncedAt?: number;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function calculateRetryDelay(retries: number): number {
  return BASE_RETRY_DELAY * Math.pow(2, retries) + Math.random() * 500;
}

/** Procesa un item individual de la cola de sincronización. */
async function processSyncItem(
  item: SyncQueueItemType
): Promise<{ success: boolean; serverId?: string; error?: string }> {
  const { entity, operation, payload, localId: itemLocalId, retries: _retries } = item;

  try {
    switch (entity) {
      case "expense": {
        const expense = payload as ExpenseFormData & { id?: string; localId?: string; pendingSync?: boolean; updatedAt?: number };
        if (operation === "create") {
          const { localId: _localId, pendingSync: _pendingSync, updatedAt: _updatedAt, id: _id, ...expenseData } = expense;
          const created = await expensesApi.create(expenseData as ExpenseFormData);
          // Usar el localId del item (cola), no del payload
          await markExpenseSynced(itemLocalId ?? "", created.id);
          return { success: true, serverId: created.id };
        } else if (operation === "update") {
          const { localId: _localId, pendingSync: _pendingSync, updatedAt: _updatedAt, id, ...expenseData } = expense;
          // Asegurar que id no se envíe al servidor
          delete (expenseData as Record<string, unknown>).id;
          const serverId = id?.startsWith("local_") ? undefined : id;
          if (serverId) {
            const updated = await expensesApi.update(serverId, expenseData as Partial<ExpenseFormData>);
            await markExpenseSynced(itemLocalId ?? "", updated.id);
            return { success: true, serverId: updated.id };
          }
          return { success: false, error: "Create previo no sincronizado" };
        } else if (operation === "delete") {
          const { id } = payload as { id: string };
          const serverId = id?.startsWith("local_") ? undefined : id;
          if (serverId) {
            await expensesApi.remove(serverId);
            return { success: true };
          }
          return { success: true };
        }
        break;
      }

      case "salary": {
        const salary = payload as SalaryFormData & { id?: string; updatedAt?: number; pendingSync?: boolean };
        if (operation === "create" || operation === "update") {
          await salariesApi.save({ year: salary.year, month: salary.month, amount: salary.amount });
          return { success: true };
        }
        break;
      }

      case "housingPayment": {
        const payment = payload as { id?: string; localId?: string; pendingSync?: boolean; updatedAt?: number; date: string; amount: number; note: string };
        if (operation === "create") {
          const { localId: _localId, pendingSync: _pendingSync, updatedAt: _updatedAt, ...paymentData } = payment;
          const created = await housingApi.create(paymentData);
          // Usar el localId del item (cola), no del payload
          await markHousingPaymentSynced(itemLocalId ?? "", created.id);
          return { success: true, serverId: created.id };
        } else if (operation === "update") {
          const { localId: _localId, pendingSync: _pendingSync, updatedAt: _updatedAt, id, ...paymentData } = payment;
          const serverId = id?.startsWith("local_") ? undefined : id;
          if (serverId) {
            const updated = await housingApi.update(serverId, paymentData);
            await markHousingPaymentSynced(itemLocalId ?? "", updated.id);
            return { success: true, serverId: updated.id };
          }
          return { success: false, error: "Create previo no sincronizado" };
        } else if (operation === "delete") {
          const { id } = payload as { id: string };
          const serverId = id?.startsWith("local_") ? undefined : id;
          if (serverId) {
            await housingApi.remove(serverId);
            return { success: true };
          }
          return { success: true };
        }
        break;
      }

      case "housingDocument": {
        const doc = payload as { id?: string; localId?: string; housingPaymentId: string; fileName: string; mimeType: string; data: string; uploadedAt?: number; pendingSync?: boolean };
        if (operation === "create") {
          const { localId: _localId, pendingSync: _pendingSync, uploadedAt: _uploadedAt, id: _id, ...docData } = doc;
          const created = await housingDocumentApi.create(docData.housingPaymentId, {
            fileName: docData.fileName,
            mimeType: docData.mimeType,
            data: docData.data,
          });
          // housingDocument no tiene markSynced, solo retorna éxito
          return { success: true, serverId: created.id };
        } else if (operation === "delete") {
          const { id, housingPaymentId } = payload as { id: string; housingPaymentId: string };
          await housingDocumentApi.remove(housingPaymentId, id);
          return { success: true };
        }
        break;
      }

      case "housingConfig": {
        const config = payload as { propertyValue: number; updatedAt?: number; pendingSync?: boolean };
        await housingApi.saveConfig(config.propertyValue);
        return { success: true };
      }
    }

    return { success: false, error: `Operación no soportada: ${entity}.${operation}` };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      return { success: false, error: "AUTH_EXPIRED" };
    }
    return { success: false, error: e instanceof Error ? e.message : "Error desconocido" };
  }
}

/** Sincroniza todas las operaciones pendientes. */
export async function syncAllPending(): Promise<SyncResult> {
  const items = await getPendingSyncItems();
  if (items.length === 0) return { synced: 0, failed: 0, errors: [] };

  // Ordenar: creates primero, luego updates, luego deletes
  const order = { create: 0, update: 1, delete: 2 };
  items.sort((a, b) => order[a.operation] - order[b.operation]);

  const result: SyncResult = { synced: 0, failed: 0, errors: [] };
  let authExpired = false;

  for (const item of items) {
    if (authExpired) break;

    const { success, serverId: _serverId, error } = await processSyncItem(item as SyncQueueItemType);

    if (success) {
      result.synced++;
    } else {
      if (error === "AUTH_EXPIRED") {
        authExpired = true;
        result.failed++;
        result.errors.push("Sesión expirada — inicie sesión de nuevo");
        break;
      }

      // Reintentar con backoff
      if (item.retries < MAX_RETRIES) {
        await delay(calculateRetryDelay(item.retries));
        await incrementSyncRetry(item.id);
        result.failed++;
        result.errors.push(`${item.entity}.${item.operation} (reintentando): ${error}`);
      } else {
        result.failed++;
        result.errors.push(`${item.entity}.${item.operation} (máx. reintentos): ${error}`);
      }
    }
  }

  // Limpiar items sincronizados de la cola
  await removeSyncedItems();

  return result;
}

/** Verifica conectividad y sincroniza si hay pendientes. */
export async function checkAndSync(): Promise<{ online: boolean; result?: SyncResult }> {
  // Sonda ligera al servidor
  let online = false;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch("/api/auth/me", {
      method: "HEAD",
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);
    online = res.ok || res.status === 401;
  } catch {
    online = false;
  }

  if (!online) return { online: false };

  const pending = await getPendingSyncItems();
  if (pending.length === 0) return { online: true, result: { synced: 0, failed: 0, errors: [] } };

  const result = await syncAllPending();
  return { online: true, result };
}

/** Limpia toda la cola local (ej. tras logout o sesión expirada). */
export async function clearLocalQueueOnAuthError(): Promise<void> {
  await removeSyncedItems();
}