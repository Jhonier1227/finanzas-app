import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/db/current-user";
import { housingConfigSchema } from "@/lib/validations";
import { jsonError } from "@/lib/api";
import { requireCsrf } from "@/lib/api/csrf-middleware";
import { withErrorHandling, type RouteContext } from "@/lib/api-error-handler";

export const dynamic = "force-dynamic";

/** GET /api/housing/config — valor del inmueble del usuario (o null si no se configuró). */
export const GET = withErrorHandling(async (_request: NextRequest, _context: RouteContext) => {
  const userId = await getCurrentUserId();
  if (!userId) return jsonError("No autorizado", 401);

  const config = await prisma.housingConfig.findUnique({
    where: { userId },
    select: { propertyValue: true, updatedAt: true },
  });
  return NextResponse.json(config);
});

/** PUT /api/housing/config — crea o actualiza el valor del inmueble (upsert). */
export const PUT = withErrorHandling(async (request: NextRequest) => {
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

  const parsed = housingConfigSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Datos inválidos");
  }

  const config = await prisma.housingConfig.upsert({
    where: { userId },
    create: { userId, propertyValue: parsed.data.propertyValue },
    update: { propertyValue: parsed.data.propertyValue },
    select: { propertyValue: true, updatedAt: true },
  });
  return NextResponse.json(config);
});
