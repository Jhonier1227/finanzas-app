import { Redis } from "@upstash/redis";
import { getClientIp, createRateLimitKey, RATE_LIMIT_CONFIG } from "./rate-limit";

/**
 * Rate limiting persistente con Redis (Upstash).
 * Compatible con serverless/edge. Requiere UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN en env.
 * Fallback a memoria si no está configurado.
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

// Cliente Redis opcional (solo se inicializa si hay credenciales)
let redis: Redis | null = null;

function getRedis(): Redis | null {
  if (redis) return redis;
  
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  
  if (!url || !token) {
    console.warn("[RateLimit] UPSTASH_REDIS_REST_URL/TOKEN no configurados, usando fallback en memoria");
    return null;
  }
  
  try {
    redis = new Redis({ url, token });
    return redis;
  } catch (e) {
    console.error("[RateLimit] Error inicializando Redis:", e);
    return null;
  }
}

/**
 * Rate limit con Redis persistente + fallback a memoria.
 * @param key Identificador único (ej. "login:192.168.1.1")
 * @param limit Máximo requests permitidos en la ventana
 * @param windowMs Ventana en milisegundos (ej. 60_000 = 1 min)
 * @returns { allowed: boolean; retryAfter?: number; remaining: number }
 */
export async function rateLimitRedis(
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfter?: number; remaining: number }> {
  const r = getRedis();
  const redisKey = `ratelimit:${key}`;

  if (r) {
    try {
      // Usar pipeline para atomicidad: INCR + EXPIRE
      const pipeline = r.pipeline();
      pipeline.incr(redisKey);
      pipeline.pttl(redisKey);
      const results = await pipeline.exec();
      
      const count = results[0] as number;
      const ttl = results[1] as number;
      
      if (count === 1) {
        // Primera request, setear expiración
        await r.pexpire(redisKey, windowMs);
        return { allowed: true, remaining: limit - 1 };
      }
      
      if (count > limit) {
        const retryAfter = ttl > 0 ? Math.ceil(ttl / 1000) : Math.ceil(windowMs / 1000);
        return { allowed: false, retryAfter, remaining: 0 };
      }
      
      return { allowed: true, remaining: limit - count };
    } catch (e) {
      console.error("[RateLimit Redis] Error, fallback a memoria:", e);
      // Caer a fallback en memoria
    }
  }
  
  // Fallback en memoria (código original)
  return rateLimitMemory(key, limit, windowMs);
}

// --- Fallback en memoria (idéntico al original) ---

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const memoryStore = new Map<string, RateLimitEntry>();

function cleanupMemory(): void {
  const now = Date.now();
  for (const [key, entry] of memoryStore.entries()) {
    if (entry.resetAt <= now) {
      memoryStore.delete(key);
    }
  }
}

if (typeof setInterval !== "undefined") {
  setInterval(cleanupMemory, 5 * 60 * 1000);
}

function rateLimitMemory(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfter?: number; remaining: number } {
  const now = Date.now();
  const entry = memoryStore.get(key);

  if (!entry || entry.resetAt <= now) {
    memoryStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }

  if (entry.count >= limit) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    return { allowed: false, retryAfter, remaining: 0 };
  }

  entry.count += 1;
  return { allowed: true, remaining: limit - entry.count };
}

// Exportar función unificada
export async function checkRateLimitRedis(
  request: Request,
  pathname: string
): Promise<{ allowed: boolean; retryAfter?: number; remaining: number }> {
  const config = RATE_LIMIT_CONFIG[pathname as keyof typeof RATE_LIMIT_CONFIG];
  if (!config) return { allowed: true, remaining: 999 };

  const ip = getClientIp(request);
  const key = createRateLimitKey(pathname, ip);
  return rateLimitRedis(key, config.limit, config.windowMs);
}

// Re-exportar utilidades del original
export { getClientIp, createRateLimitKey, RATE_LIMIT_CONFIG };