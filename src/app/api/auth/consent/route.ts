import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/db/current-user";
import { jsonError } from "@/lib/api";
import { requireCsrf } from "@/lib/api/csrf-middleware";
import { withErrorHandling } from "@/lib/api-error-handler";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/consent
 * Registra la aceptación de la política de datos por parte del usuario.
 * Requiere sesión válida y CSRF.
 */
export const POST = withErrorHandling(async (request: NextRequest) => {
  const csrf = await requireCsrf(request);
  if (!csrf.valid) return csrf.response!;

  const userId = await getCurrentUserId();
  if (!userId) return jsonError("No autorizado", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Cuerpo JSON inválido");
  }

  const { accepted } = body as { accepted?: boolean };
  if (!accepted) {
    return jsonError("Debes aceptar la política de datos para continuar");
  }

  const policyVersion = "1.0"; // versión actual de la política
  const policyAcceptedAt = new Date();

  await prisma.user.update({
    where: { id: userId },
    data: {
      dataPolicyAcceptedAt: policyAcceptedAt,
      dataPolicyVersion: policyVersion,
    },
  });

  return NextResponse.json({ ok: true });
});