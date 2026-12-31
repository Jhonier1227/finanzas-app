/**
 * Funciones de limpieza de IndexedDB que se ejecutan SOLO en el cliente (navegador).
 * NO importan nada de 'next/headers' ni de ningún módulo de servidor.
 * Usan directamente la librería 'idb' para acceder a IndexedDB.
 */

import { openDB } from "idb";

const DB_NAME = "finanzas-app-offline";
const DB_VERSION = 1;

/**
 * Limpia la cola de sincronización en IndexedDB.
 * Solo debe llamarse desde el navegador, nunca desde el servidor.
 */
export async function clearLocalIndexedDB(): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    const db = await openDB<{
      syncQueue: {
        key: string;
        value: {
          id: string;
          entity: string;
          operation: string;
          payload: unknown;
          localId?: string;
          retries: number;
          serverSyncedAt?: number;
        };
        indexes: {
          "by-entity": string;
          "by-created": number;
        };
      };
    }>("finanzas-app-offline", 1, {
      upgrade(db) {
        // No crear nada si ya existe
      },
    });

    const tx = db.transaction("syncQueue", "readwrite");
    const store = tx.objectStore("syncQueue");
    await store.clear();
    await tx.done;
  } catch (error) {
    console.error("Error limpiando IndexedDB:", error);
  }
}
