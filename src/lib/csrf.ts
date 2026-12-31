import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

export const CSRF_COOKIE = "finanzas_csrf";
const CSRF_HEADER = "x-csrf-token";

/**
 * Genera un token CSRF criptográficamente seguro.
 */
function generateToken(): string {
  return randomBytes(32).toString("hex");
}

/**
 * Obtiene el token CSRF actual de la cookie.
 */
export async function getCsrfToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(CSRF_COOKIE)?.value ?? null;
}

/**
 * Genera y establece un nuevo token CSRF en la cookie.
 * Debe llamarse desde un Route Handler (login, register, etc.).
 */
export async function setCsrfToken(): Promise<string> {
  const token = generateToken();
  const cookieStore = await cookies();
  cookieStore.set(CSRF_COOKIE, token, {
    httpOnly: false, // Debe ser false para que JavaScript pueda leerlo y enviarlo en el header x-csrf-token
    sameSite: "lax",
    path: "/",
    secure: process.env.SESSION_COOKIE_SECURE === "true" || process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30, // 30 días (igual que la sesión)
  });
  return token;
}

/**
 * Valida el token CSRF enviado en el header contra la cookie.
 * Retorna true si es válido, false si no coincide o falta.
 */
export async function validateCsrfToken(request: Request): Promise<boolean> {
  // Solo validar mutaciones
  const method = request.method;
  if (["GET", "HEAD", "OPTIONS"].includes(method)) {
    return true;
  }

  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(CSRF_COOKIE)?.value;
  const headerToken = request.headers.get(CSRF_HEADER);

  if (!cookieToken || !headerToken) {
    return false;
  }

  // Comparación en tiempo constante para evitar timing attacks
  return timingSafeEqual(cookieToken, headerToken);
}

/**
 * Comparación en tiempo constante para evitar timing attacks.
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/**
 * Helper para obtener el token CSRF y pasarlo al cliente (en formularios SSR).
 * Útil si se renderiza un formulario en el servidor.
 */
export async function getCsrfTokenForForm(): Promise<string> {
  let token = await getCsrfToken();
  if (!token) {
    token = await setCsrfToken();
  }
  return token;
}

/**
 * Middleware helper para Route Handlers que requieren CSRF.
 * Uso:
 *   const csrfValid = await validateCsrfOrError(request);
 *   if (!csrfValid) return jsonError("Token CSRF inválido", 403);
 */
export async function validateCsrfOrError(request: Request): Promise<{ valid: boolean; error?: string }> {
  const valid = await validateCsrfToken(request);
  if (!valid) {
    return { valid: false, error: "Token CSRF inválido o expirado" };
  }
  return { valid: true };
}