import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { createRecoveryCode } from "@/lib/auth/recovery-code";
import { withErrorHandling } from "@/lib/api-error-handler";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/recover-code
 * Solicita un código de recuperación para el email dado.
 * Devuelve el código en la respuesta (para uso personal; en producción se enviaría por email).
 * Rate limit: 2 req/hora por IP (para evitar spam).
 */
export const POST = withErrorHandling(async (request: NextRequest) => {
  // Rate limiting más estricto: 2 req/hora
  const rl = checkRateLimit(request, "/api/auth/recover-code");
  if (!rl.allowed) {
    return jsonError("Demasiadas solicitudes. Intente en una hora.", 429, {
      "Retry-After": String(rl.retryAfter ?? 3600),
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Cuerpo JSON inválido");
  }

  const { email } = body as { email?: string };
  if (!email) {
    return jsonError("Email requerido");
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  // Siempre responder OK para no revelar si el email existe
  if (!user) {
    return NextResponse.json({ ok: true });
  }

  const code = await createRecoveryCode(user.id);

  // En producción: enviar por email. Aquí lo devolvemos para uso personal.
  return NextResponse.json({ ok: true, code });
});