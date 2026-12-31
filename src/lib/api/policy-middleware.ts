import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/db/current-user";
import { jsonError } from "@/lib/api";

/**
 * Verifica si el usuario actual ha aceptado la política de datos vigente.
 * Uso:
 *   const policy = await requirePolicyAccepted(request);
 *   if (!policy.accepted) return policy.response;
 */
export async function requirePolicyAccepted(request: NextRequest): Promise<{
  accepted: boolean;
  response?: NextResponse;
}> {
  const userId = await getCurrentUserId();
  if (!userId) return { accepted: false, response: jsonError("No autorizado", 401) };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { dataPolicyAcceptedAt: true, dataPolicyVersion: true },
  });

  if (!user) return { accepted: false, response: jsonError("Usuario no encontrado", 404) };

  const currentPolicyVersion = "1.0"; // versión actual de la política

  // Verificar si el usuario ha aceptado la versión vigente
  if (!user.dataPolicyAcceptedAt || user.dataPolicyVersion !== currentPolicyVersion) {
    return {
      accepted: false,
      response: jsonError(
        "Debes aceptar la política de datos vigente para acceder a esta función",
        403
      ),
    };
  }

  return { accepted: true };
}

/**
 * Wrapper para Route Handlers que requieren política de datos aceptada.
 * Uso:
 *   export const POST = withPolicyAccepted(async (request, context) => { ... });
 */
export function withPolicyAccepted(
  handler: (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<NextResponse>
) {
  return async (request: NextRequest, context: { params: Promise<Record<string, string>> }) => {
    const policy = await requirePolicyAccepted(request);
    if (!policy.accepted) {
      return policy.response!;
    }
    return handler(request, context);
  };
}

/**
 * Wrapper combinado: CSRF + Política de datos.
 * Uso:
 *   export const POST = withCsrfAndPolicy(async (request, context) => { ... });
 */
export function withCsrfAndPolicy(
  handler: (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<NextResponse>
) {
  return async (request: NextRequest, context: { params: Promise<Record<string, string>> }) => {
    // Primero CSRF
    const { requireCsrf } = await import("@/lib/api/csrf-middleware");
    const csrf = await requireCsrf(request);
    if (!csrf.valid) return csrf.response!;

    // Luego política de datos
    const policy = await requirePolicyAccepted(request);
    if (!policy.accepted) return policy.response!;

    return handler(request, context);
  };
}