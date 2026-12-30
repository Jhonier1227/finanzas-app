import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { recoverSchema } from "@/lib/validations";
import { jsonError } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { validateAndConsumeRecoveryCode } from "@/lib/auth/recovery-code";
import { withErrorHandling } from "@/lib/api-error-handler";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/recover  (recuperación de contraseña con código TOTP/BD)
 * Body: { email, code, newPassword }.
 * - `code` se valida contra la BD (hash bcrypt, expiración 15 min, un solo uso).
 * - Al cambiar la contraseña se revocan todas las sesiones del usuario.
 * Ruta pública a propósito (se usa sin sesión, cuando se olvidó la clave);
 * el proxy la permite por estar bajo /api/auth/*.
 * Rate limit: 3 req/min por IP.
 */
export const POST = withErrorHandling(async (request: NextRequest) => {
  // Rate limiting
  const rl = checkRateLimit(request, "/api/auth/recover");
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

  const parsed = recoverSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Datos inválidos");
  }

  const { email, code, newPassword } = parsed.data;

  const userId = await validateAndConsumeRecoveryCode(email, code);
  if (!userId) {
    return jsonError("Código de verificación incorrecto o expirado", 401);
  }

  const passwordHash = await bcrypt.hash(newPassword, 10); // RNF-01
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });
  // Revocar todo: la clave anterior queda inservible en todos los dispositivos.
  await prisma.session.deleteMany({ where: { userId } });

  return NextResponse.json({ ok: true });
});