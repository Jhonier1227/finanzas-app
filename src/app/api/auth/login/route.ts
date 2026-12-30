import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { loginSchema } from "@/lib/validations";
import { createSession } from "@/lib/auth/session";
import { jsonError } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { setCsrfToken } from "@/lib/csrf";
import {
  isLocked,
  registerFailedAttempt,
  resetAttempts,
  remainingLockoutSeconds,
} from "@/lib/auth/login-attempts";
import { MAX_FAILED_ATTEMPTS } from "@/lib/auth/login-attempts";
import { logSecurityEvent } from "@/lib/security-logger";
import { withErrorHandling } from "@/lib/api-error-handler";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/login  (RF-02)
 * Verifica credenciales y crea sesión con cookie httpOnly.
 * Rate limit: 5 req/min por IP.
 * Bloqueo de cuenta tras 5 intentos fallidos (15 min).
 */
export const POST = withErrorHandling(async (request: NextRequest) => {
  // Rate limiting
  const rl = checkRateLimit(request, "/api/auth/login");
  if (!rl.allowed) {
    return jsonError("Demasiadas solicitudes. Intente en unos segundos.", 429, {
      "Retry-After": String(rl.retryAfter ?? 60),
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Cuerpo JSON inválido");
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Datos inválidos");
  }

  const { email, password } = parsed.data;

  // Comprobar bloqueo por intentos fallidos (antes de tocar BD)
  if (isLocked(email)) {
    const remaining = remainingLockoutSeconds(email);
    logSecurityEvent("ACCOUNT_LOCKED", { email, ip: getClientIp(request) });
    return jsonError(
      `Cuenta temporalmente bloqueada por intentos fallidos. Intente en ${remaining} s.`,
      423
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, passwordHash: true },
  });

  // Mensaje genérico a propósito: no revelar si el correo existe o no.
  const credencialesOk =
    user && (await bcrypt.compare(password, user.passwordHash));
  if (!user || !credencialesOk) {
    const nowBlocked = registerFailedAttempt(email);
    logSecurityEvent("LOGIN_FAILED", { email, ip: getClientIp(request) });
    const remaining = nowBlocked
      ? remainingLockoutSeconds(email)
      : 0;
    return jsonError(
      nowBlocked
        ? `Cuenta bloqueada por 15 minutos tras ${MAX_FAILED_ATTEMPTS} intentos fallidos.`
        : "Correo o contraseña incorrectos",
      401
    );
  }

  resetAttempts(email);
  logSecurityEvent("LOGIN_SUCCESS", { email, ip: getClientIp(request) });
  await createSession(user.id);
  await setCsrfToken();
  return NextResponse.json({ id: user.id, email: user.email });
});
