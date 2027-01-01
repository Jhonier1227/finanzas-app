/**
 * Funciones de autenticación que se ejecutan en el cliente (navegador).
 * Estas funciones NO pueden importar de 'next/headers' porque usan APIs del navegador.
 */

import { clearLocalQueueOnAuthError } from "@/lib/sync-service";

/**
 * Limpia IndexedDB en el cliente después del logout.
 * Solo debe llamarse desde el navegador, nunca desde el servidor.
 */
export async function clearLocalIndexedDB(): Promise<void> {
  if (typeof window === "undefined") return;
  await clearLocalQueueOnAuthError();
}
