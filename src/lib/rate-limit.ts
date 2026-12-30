/**
 * Rate limiting simple en memoria (Map) para Serverless/Edge compatible.
 * Sin dependencias externas. Límite por IP + ruta.
 */

import { logSecurityEvent } from "@/lib/security-logger";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

/**
 * Limpia entradas expiradas cada 5 minutos (lazy cleanup).
 */
function cleanup(): void {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(key);
    }
  }
}

// Cleanup periódico (solo en servidor, no en Edge)
if (typeof setInterval !== "undefined") {
  setInterval(cleanup, 5 * 60 * 1000);
}

/**
 * Verifica y consume un slot de rate limit.
 * @param key Identificador único (ej. "login:192.168.1.1")
 * @param limit Máximo requests permitidos en la ventana
 * @param windowMs Ventana en milisegundos (ej. 60_000 = 1 min)
 * @returns { allowed: boolean; retryAfter?: number; remaining: number }
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfter?: number; remaining: number } {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt <= now) {
    // Primera request o ventana expirada
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }

  if (entry.count >= limit) {
    // Límite excedido
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    return { allowed: false, retryAfter, remaining: 0 };
  }

  // Incrementar contador
  entry.count += 1;
  return { allowed: true, remaining: limit - entry.count };
}

/**
 * Extrae IP del request (considera headers de proxy).
 */
export function getClientIp(request: Request): string {
  // Headers comunes de proxy/load balancer
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }
  // Fallback: no disponible en Next.js Request directamente
  // En middleware/proxy se puede usar request.ip (NextRequest)
  return "unknown";
}

/**
 * Helper para crear clave rate-limit: "ruta:ip"
 */
export function createRateLimitKey(pathname: string, ip: string): string {
  return `${pathname}:${ip}`;
}

/**
 * Configuración de límites por endpoint.
 * Ajustar según necesidad.
 */
export const RATE_LIMIT_CONFIG = {
  // Auth (estricto - proteger contra fuerza bruta)
  "/api/auth/login": { limit: 5, windowMs: 60_000 }, // 5 req/min
  "/api/auth/register": { limit: 3, windowMs: 60_000 }, // 3 req/min
  "/api/auth/recover": { limit: 3, windowMs: 60_000 }, // 3 req/min
  "/api/auth/recover-code": { limit: 2, windowMs: 3_600_000 }, // 2 req/hora
  // Lecturas (GET) - límites altos para uso normal
  "/api/expenses": { limit: 60, windowMs: 60_000 }, // 60 req/min
  "/api/expenses/[id]": { limit: 60, windowMs: 60_000 },
  "/api/salaries": { limit: 60, windowMs: 60_000 }, // 60 req/min
  "/api/salaries/[id]": { limit: 60, windowMs: 60_000 },
  "/api/housing/payments": { limit: 60, windowMs: 60_000 },
  "/api/housing/payments/[id]": { limit: 60, windowMs: 60_000 },
  "/api/auth/me": { limit: 30, windowMs: 60_000 }, // 30 req/min
  // Escrituras (POST/PATCH/DELETE) - límites moderados
  "/api/housing/payments/[id]/documents": { limit: 10, windowMs: 60_000 }, // 10 req/min
  "/api/housing/payments/[id]/documents/[docId]": { limit: 10, windowMs: 60_000 },
  // Importación (estricta)
  "/api/import": { limit: 5, windowMs: 3_600_000 }, // 5 req/hora
} as const;

/**
 * Middleware helper para Route Handlers.
 * Uso:
 *   const rl = checkRateLimit(request, "/api/auth/login");
 *   if (!rl.allowed) return jsonError("Demasiadas solicitudes...", 429, { "Retry-After": rl.retryAfter });
 */
export function checkRateLimit(
  request: Request,
  pathname: string
): { allowed: boolean; retryAfter?: number; remaining: number } {
  const config = RATE_LIMIT_CONFIG[pathname as keyof typeof RATE_LIMIT_CONFIG];
  if (!config) return { allowed: true, remaining: 999 }; // Sin límite si no configurado

  const ip = getClientIp(request);
  const key = createRateLimitKey(pathname, ip);
  const result = rateLimit(key, config.limit, config.windowMs);
  if (!result.allowed) {
    logSecurityEvent("RATE_LIMIT_EXCEEDED", { ip, details: { pathname } });
  }
  return result;
}