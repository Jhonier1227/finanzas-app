/**
 * Control de intentos fallidos de inicio de sesión.
 * Rastrea en memoria los intentos fallidos por email y bloquea temporalmente
 * la cuenta tras superar el umbral (evita fuerza bruta contra cuentas específicas).
 * No persiste en BD: se reinicia al reiniciar el servidor (aceptable para uso personal).
 */

interface LoginAttemptEntry {
  failedCount: number;
  lockedUntil: number; // timestamp de expiración del bloqueo
}

const store = new Map<string, LoginAttemptEntry>();

export const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 2 * 60 * 1000; // 2 minutos (reducido para pruebas en local)

function cleanup(): void {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.lockedUntil <= now && entry.failedCount === 0) {
      store.delete(key);
    }
  }
}

if (typeof setInterval !== "undefined") {
  setInterval(cleanup, 5 * 60 * 1000);
}

/**
 * Registra un intento fallido para el email dado.
 * Retorna true si la cuenta está ahora bloqueada.
 */
export function registerFailedAttempt(email: string): boolean {
  const now = Date.now();
  const entry = store.get(email) || { failedCount: 0, lockedUntil: 0 };

  if (entry.lockedUntil > now) {
    return true; // aún bloqueado
  }

  entry.failedCount += 1;
  if (entry.failedCount >= MAX_FAILED_ATTEMPTS) {
    entry.lockedUntil = now + LOCKOUT_WINDOW_MS;
  }
  store.set(email, entry);
  return entry.failedCount >= MAX_FAILED_ATTEMPTS;
}

/**
 * Verifica si el email está bloqueado por intentos fallidos.
 */
export function isLocked(email: string): boolean {
  const entry = store.get(email);
  if (!entry) return false;
  if (entry.lockedUntil <= Date.now()) {
    return false;
  }
  return true;
}

/**
 * Resetea los intentos fallidos del email (tras login exitoso).
 */
export function resetAttempts(email: string): void {
  store.delete(email);
}

/**
 * Retorna los segundos restantes de bloqueo (0 si no está bloqueado).
 */
export function remainingLockoutSeconds(email: string): number {
  const entry = store.get(email);
  if (!entry || entry.lockedUntil <= Date.now()) return 0;
  return Math.ceil((entry.lockedUntil - Date.now()) / 1000);
}
