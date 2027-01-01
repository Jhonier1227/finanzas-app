import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { getCurrentUser, getCurrentUserId } from "@/lib/db/current-user";
import { profileSchema } from "@/lib/validations";
import { jsonError } from "@/lib/api";
import { withErrorHandling } from "@/lib/api-error-handler";
import { setCsrfToken } from "@/lib/csrf";

export const dynamic = "force-dynamic";

/** GET /api/auth/me — usuario actual (sin passwordHash, RNF-05). */
export const GET = withErrorHandling(async (_request: NextRequest) => {
  const userId = await getCurrentUserId();
  if (!userId) return jsonError("No autorizado", 401);

  // Crear token CSRF si no existe (duración 30 días = sesión)
  const cookieStore = await cookies();
  if (!cookieStore.get("finanzas_csrf")?.value) {
    await setCsrfToken();
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      dataPolicyAcceptedAt: true,
      dataPolicyVersion: true,
    },
  });
  if (!user) return jsonError("No autorizado", 401);

  return NextResponse.json(user);
});

/**
 * PATCH /api/auth/me — actualiza nombre y apellido del perfil (N6).
 * Los textos vacíos borran el dato (se guardan como null).
 */
export const PATCH = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId();
  if (!userId) return jsonError("No autorizado", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Cuerpo JSON inválido");
  }

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Datos inválidos");
  }

  const data: { firstName?: string | null; lastName?: string | null } = {};
  if (parsed.data.firstName !== undefined) {
    data.firstName = parsed.data.firstName === "" ? null : parsed.data.firstName;
  }
  if (parsed.data.lastName !== undefined) {
    data.lastName = parsed.data.lastName === "" ? null : parsed.data.lastName;
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data,
    select: { id: true, email: true, firstName: true, lastName: true },
  });
  return NextResponse.json(user);
});

/**
 * DELETE /api/auth/me — cierra sesión del usuario actual.
 * Borra la sesión en BD y la cookie. NO borra el usuario ni sus datos.
 * Para eliminar la cuenta completamente usar /api/auth/account/delete.
 */
export const DELETE = withErrorHandling(async (_request: NextRequest) => {
  const userId = await getCurrentUserId();
  if (!userId) return jsonError("No autorizado", 401);

  await prisma.session.deleteMany({ where: { userId } });

  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);

  return NextResponse.json({ ok: true });
});
