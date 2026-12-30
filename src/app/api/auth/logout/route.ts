import { NextResponse, type NextRequest } from "next/server";
import { destroyCurrentSession } from "@/lib/auth/session";
import { requireCsrf } from "@/lib/api/csrf-middleware";
import { withErrorHandling } from "@/lib/api-error-handler";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/logout  (RF-02)
 * Invalida la sesión en BD (revocable, ver MODELO-DATOS.md §3.4) y
 * borra la cookie del cliente.
 */
export const POST = withErrorHandling(async (request: NextRequest) => {
  const csrf = await requireCsrf(request);
  if (!csrf.valid) return csrf.response!;

  await destroyCurrentSession();
  return new NextResponse(null, { status: 204 });
});
