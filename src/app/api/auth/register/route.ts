import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { registerSchema } from "@/lib/validations";
import { createSession } from "@/lib/auth/session";
import { jsonError } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { setCsrfToken } from "@/lib/csrf";
import { withErrorHandling } from "@/lib/api-error-handler";
import { clearLocalQueueOnAuthError } from "@/lib/sync-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/register  (RF-01)
 * Crea el usuario y abre sesión de inmediato (auto-login).
 * Rate limit: 3 req/min por IP.
 */
export const POST = withErrorHandling(async (request: NextRequest) => {
  // Rate limiting
  const rl = checkRateLimit(request, "/api/auth/register");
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

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Datos inválidos");
  }

  const { email, password } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 10); // RNF-01

  try {
    const user = await prisma.user.create({
      data: { email, passwordHash },
      select: { id: true, email: true },
    });
    await createSession(user.id);
    await setCsrfToken();
    // Limpiar IndexedDB para evitar que operaciones pendientes de otra cuenta
    // se sincronicen con la nueva cuenta
    await clearLocalQueueOnAuthError();
    return NextResponse.json(user, { status: 201 });
  } catch (e) {
    if (e && typeof e === "object" && "code" in e && e.code === "P2002") {
      return jsonError("Ya existe una cuenta con ese correo", 409);
    }
    throw e;
  }
});
