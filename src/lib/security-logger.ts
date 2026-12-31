/**
 * Logger de eventos de seguridad.
 * Registra únicamente metadatos no sensibles (sin contraseñas, tokens, PII).
 * En desarrollo imprime a consola; en producción puede enviarse a un servicio
 * de logs externo.
 */

export type SecurityEvent =
  | "LOGIN_FAILED"
  | "LOGIN_SUCCESS"
  | "RATE_LIMIT_EXCEEDED"
  | "CSRF_FAILED"
  | "UNAUTHORIZED_ACCESS"
  | "SESSION_EXPIRED"
  | "ACCOUNT_LOCKED"
  | "ACCOUNT_UNLOCKED"
  | "ACCOUNT_DELETED"
  | "PASSWORD_CHANGED";

interface SecurityLogEntry {
  event: SecurityEvent;
  timestamp: string;
  ip?: string;
  email?: string; // solo si es necesario y no es la contraseña
  userAgent?: string;
  details?: Record<string, unknown>;
}

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

function sanitizeEmail(email?: string): string | undefined {
  if (!email) return undefined;
  // Mostrar solo el dominio para evitar exponer emails completos en logs
  const atIndex = email.indexOf("@");
  if (atIndex === -1) return email;
  return `***@${email.slice(atIndex + 1)}`;
}

export function logSecurityEvent(
  event: SecurityEvent,
  entry: Omit<SecurityLogEntry, "event" | "timestamp"> = {}
): void {
  const logEntry: SecurityLogEntry = {
    event,
    timestamp: new Date().toISOString(),
    ...entry,
    email: sanitizeEmail(entry.email),
  };

  const logMessage = `[SECURITY] ${JSON.stringify(logEntry)}`;

  if (isProduction()) {
    // En producción, usar un transporte adecuado (archivo, servicio externo, etc.)
    // Por ahora se imprime a stderr para que sea capturado por el gestor de logs.
    console.error(logMessage);
  } else if (process.env.NODE_ENV === "development") {
    console.warn(logMessage);
  }
}
