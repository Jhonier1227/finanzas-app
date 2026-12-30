import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/db/current-user";
import { salaryPatchSchema } from "@/lib/validations";
import { jsonError, notFound } from "@/lib/api";
import { requireCsrf } from "@/lib/api/csrf-middleware";
import { withErrorHandling, type RouteContext } from "@/lib/api-error-handler";

export const dynamic = "force-dynamic";

const salarySelect = {
  id: true,
  year: true,
  month: true,
  amount: true,
} as const;

/** PATCH /api/salaries/[id]  (solo si el sueldo pertenece al usuario) */
export const PATCH = withErrorHandling(
  async (request: NextRequest, ctx: RouteContext) => {
    const csrf = await requireCsrf(request);
    if (!csrf.valid) return csrf.response!;

    const userId = await getCurrentUserId();
    if (!userId) return jsonError("No autorizado", 401);

    const { id } = (await ctx.params) as { id: string };

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Cuerpo JSON inválido");
    }

    const parsed = salaryPatchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ?? "Datos de sueldo inválidos"
      );
    }

    try {
      const salary = await prisma.salary.update({
        where: { id, userId },
        data: parsed.data,
        select: salarySelect,
      });
      return NextResponse.json(salary);
    } catch (e) {
      if (e && typeof e === "object" && "code" in e) {
        if (e.code === "P2025") return notFound();
        if (e.code === "P2002")
          return jsonError("Ya existe un sueldo para ese mes", 409);
      }
      throw e;
    }
  }
);

/** DELETE /api/salaries/[id]  (solo si el sueldo pertenece al usuario) */
export const DELETE = withErrorHandling(
  async (request: NextRequest, ctx: RouteContext) => {
    const csrf = await requireCsrf(request);
    if (!csrf.valid) return csrf.response!;

    const userId = await getCurrentUserId();
    if (!userId) return jsonError("No autorizado", 401);

    const { id } = (await ctx.params) as { id: string };

    try {
      await prisma.salary.delete({ where: { id, userId } });
      return new NextResponse(null, { status: 204 });
    } catch (e) {
      if (e && typeof e === "object" && "code" in e && e.code === "P2025")
        return notFound();
      throw e;
    }
  }
);
