import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/db/current-user";
import { jsonError, notFound } from "@/lib/api";
import { requireCsrf } from "@/lib/api/csrf-middleware";
import { withErrorHandling, type RouteContext } from "@/lib/api-error-handler";

export const dynamic = "force-dynamic";

const documentWithDataSelect = {
  id: true,
  fileName: true,
  mimeType: true,
  size: true,
  data: true, // base64 — se usa para mostrar/descargar la imagen
  uploadedAt: true,
} as const;

/** GET /api/housing/payments/[id]/documents/[docId] — documento completo con imagen base64. */
export const GET = withErrorHandling(
  async (_request: NextRequest, ctx: RouteContext) => {
    const userId = await getCurrentUserId();
    if (!userId) return jsonError("No autorizado", 401);

    const { docId } = (await ctx.params) as { docId: string };

    // Verificar que el documento pertenece al usuario (vía housingPayment)
    const document = await prisma.housingDocument.findUnique({
      where: { id: docId },
      select: {
        ...documentWithDataSelect,
        housingPayment: { select: { userId: true } },
      },
    });
    if (!document || document.housingPayment.userId !== userId) return notFound();

    return NextResponse.json(document);
  }
);

/** DELETE /api/housing/payments/[id]/documents/[docId] — elimina un documento adjunto. */
export const DELETE = withErrorHandling(
  async (request: NextRequest, ctx: RouteContext) => {
    const csrf = await requireCsrf(request);
    if (!csrf.valid) return csrf.response!;

    const userId = await getCurrentUserId();
    if (!userId) return jsonError("No autorizado", 401);

    const { docId } = (await ctx.params) as { docId: string };

    // Verificar que el documento pertenece al usuario (vía housingPayment)
    const document = await prisma.housingDocument.findUnique({
      where: { id: docId },
      select: { id: true, housingPayment: { select: { userId: true } } },
    });
    if (!document || document.housingPayment.userId !== userId) return notFound();

    try {
      await prisma.housingDocument.delete({ where: { id: docId } });
      return new NextResponse(null, { status: 204 });
    } catch (e) {
      if (e && typeof e === "object" && "code" in e && e.code === "P2025")
        return notFound();
      throw e;
    }
  }
);
