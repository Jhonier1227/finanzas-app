import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/db/current-user";
import { jsonError } from "@/lib/api";
import { requireCsrf } from "@/lib/api/csrf-middleware";
import { withErrorHandling } from "@/lib/api-error-handler";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/account/delete
 * Elimina la cuenta del usuario y todos sus datos de forma permanente.
 * Requiere CSRF y sesión válida.
 * Registra el resultado en DeletionLog (sin datos personales).
 */
export const POST = withErrorHandling(async (request: NextRequest) => {
  const csrf = await requireCsrf(request);
  if (!csrf.valid) return csrf.response!;

  const userId = await getCurrentUserId();
  if (!userId) return jsonError("No autorizado", 401);

  let result = "failed";
  try {
    // Borrar usuario y todos sus datos en cascada (Prisma lo hace por onDelete: Cascade)
    await prisma.user.delete({ where: { id: userId } });
    result = "success";

    // Limpiar cookie de sesión
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();
    cookieStore.delete("finanzas_session");

    return NextResponse.json({ ok: true });
  } catch (e) {
    // Log del fallo
    await prisma.deletionLog.create({
      data: { userId, result: "failed" },
    }).catch(() => {}); // best effort
    throw e;
  } finally {
    // Log del resultado (éxito o fallo)
    if (result === "success") {
      await prisma.deletionLog.create({
        data: { userId, result: "success" },
      }).catch(() => {});
    }
  }
});