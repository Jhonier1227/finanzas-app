import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/db/current-user";
import { expenseSchema, monthQuerySchema } from "@/lib/validations";
import { jsonError } from "@/lib/api";
import { requireCsrf } from "@/lib/api/csrf-middleware";
import { withErrorHandling } from "@/lib/api-error-handler";

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const dynamic = "force-dynamic";

const expenseSelect = {
  id: true,
  category: true,
  productName: true,
  description: true,
  price: true,
  type: true,
  date: true,
} as const;

/** GET /api/expenses?year=&month=&page=&limit=  (sin parámetros: todos los del usuario) */
export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId();
  if (!userId) return jsonError("No autorizado", 401);

  const parsed = monthQuerySchema.safeParse({
    year: request.nextUrl.searchParams.get("year") ?? undefined,
    month: request.nextUrl.searchParams.get("month") ?? undefined,
  });
  if (!parsed.success) return jsonError("Parámetros year/month inválidos");

  const pagination = paginationSchema.safeParse({
    page: request.nextUrl.searchParams.get("page") ?? undefined,
    limit: request.nextUrl.searchParams.get("limit") ?? undefined,
  });
  if (!pagination.success) return jsonError("Parámetros page/limit inválidos");

  const { year, month } = parsed.data;
  const { page, limit } = pagination.data;
  let dateFilter = {};
  if (year && month) {
    const start = `${year}-${String(month).padStart(2, "0")}-01`;
    const end = new Date(year, month, 0).toISOString().slice(0, 10);
    dateFilter = { date: { gte: start, lte: end } };
  } else if (year) {
    dateFilter = { date: { gte: `${year}-01-01`, lte: `${year}-12-31` } };
  }

  const [expenses, total] = await prisma.$transaction([
    prisma.expense.findMany({
      where: { userId, ...dateFilter },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      select: expenseSelect,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.expense.count({ where: { userId, ...dateFilter } }),
  ]);

  return NextResponse.json({ data: expenses, total, page, limit });
});

/** POST /api/expenses  (crea un gasto del usuario actual) */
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

  const parsed = expenseSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      parsed.error.issues[0]?.message ?? "Datos de gasto inválidos"
    );
  }

  const expense = await prisma.expense.create({
    data: { ...parsed.data, userId },
    select: expenseSelect,
  });
  return NextResponse.json(expense, { status: 201 });
});
