import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/db/current-user";
import { housingDocumentSchema } from "@/lib/validations";
import { jsonError, notFound } from "@/lib/api";
import { requireCsrf } from "@/lib/api/csrf-middleware";
import { withErrorHandling, type RouteContext } from "@/lib/api-error-handler";

export const dynamic = "force-dynamic";

const documentSelect = {
  id: true,
  fileName: true,
  mimeType: true,
  size: true,
  uploadedAt: true,
  // `data` (base64) se excluye en el listado para ahorrar ancho de banda;
  // se solicita por separado en GET /documents/[docId]
} as const;

/** GET /api/housing/payments/[id]/documents — metadatos de los documentos de un pago. */
export const GET = withErrorHandling(
  async (_request: NextRequest, ctx: RouteContext) => {
    const userId = await getCurrentUserId();
    if (!userId) return jsonError("No autorizado", 401);

    const { id } = (await ctx.params) as { id: string };

    // Verificar que el pago pertenece al usuario
    const payment = await prisma.housingPayment.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!payment || payment.userId !== userId) return notFound();

    const documents = await prisma.housingDocument.findMany({
      where: { housingPaymentId: id },
      select: documentSelect,
      orderBy: { uploadedAt: "desc" },
    });
    return NextResponse.json(documents);
  }
);

/** POST /api/housing/payments/[id]/documents — sube una foto (base64 en JSON). */
export const POST = withErrorHandling(
  async (request: NextRequest, ctx: RouteContext) => {
    const csrf = await requireCsrf(request);
    if (!csrf.valid) return csrf.response!;

    const userId = await getCurrentUserId();
    if (!userId) return jsonError("No autorizado", 401);

    const { id } = (await ctx.params) as { id: string };

    // Verificar que el pago pertenece al usuario
    const payment = await prisma.housingPayment.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!payment || payment.userId !== userId) return notFound();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Cuerpo JSON inválido");
    }

    const parsed = housingDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ?? "Datos del documento inválidos"
      );
    }

    const { fileName, mimeType, data } = parsed.data;
    // Tamaño aproximado en bytes del payload base64
    const size = Math.ceil((data.length * 3) / 4);

    const document = await prisma.housingDocument.create({
      data: {
        userId,
        housingPaymentId: id,
        fileName,
        mimeType,
        size,
        data,
      },
      select: documentSelect,
    });
    return NextResponse.json(document, { status: 201 });
  }
);
