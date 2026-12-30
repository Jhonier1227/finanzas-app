import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/db/current-user";
import { expenseSchema } from "@/lib/validations";
import { requireCsrf } from "@/lib/api/csrf-middleware";
import { withErrorHandling } from "@/lib/api-error-handler";

vi.mock("@/lib/db", () => ({
  prisma: {
    expense: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/auth/session", () => ({
  getSessionUserId: vi.fn(),
}));

vi.mock("@/lib/api/csrf-middleware", () => ({
  requireCsrf: vi.fn(),
}));

vi.mock("@/lib/validations", () => ({
  expenseSchema: {
    safeParse: vi.fn(),
  },
}));

import { POST } from "./route";

describe("POST /api/expenses — integración", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Simular usuario autenticado
    vi.mocked(getCurrentUserId).mockResolvedValue("user-1");
    // Simular CSRF válido
    vi.mocked(requireCsrf).mockResolvedValue({ valid: true });
    // Schema parse exitoso
    vi.mocked(expenseSchema.safeParse).mockReturnValue({
      success: true,
      data: {
        category: "Alimentación",
        productName: "Comida",
        description: "Cena",
        price: 50000,
        type: "realizado",
        date: "2026-12-10",
      },
    });
    // Prisma create retorna un gasto
    vi.mocked(prisma.expense.create).mockResolvedValue({
      id: "exp-1",
      category: "Alimentación",
      productName: "Comida",
      description: "Cena",
      price: 50000,
      type: "realizado",
      date: "2026-12-10",
      userId: "user-1",
    });
  });

  it("debe crear un gasto y responder 201", async () => {
    const request = {
      json: async () => ({
        category: "Alimentación",
        productName: "Comida",
        description: "Cena",
        price: 50000,
        type: "realizado",
        date: "2026-12-10",
      }),
      method: "POST" as const,
      headers: new Headers({
        "content-type": "application/json",
        "x-csrf-token": "test-csrf",
      }),
    } as never as Request;

    const response = await POST(request, { params: Promise.resolve({}) } as never);

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.id).toBe("exp-1");
    expect(body.category).toBe("Alimentación");
  });

  it("debe responder 401 si no hay sesión", async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null);
    vi.mocked(requireCsrf).mockResolvedValue({ valid: true });

    const request = {
      json: async () => ({
        category: "Alimentación",
        productName: "Comida",
        description: "Cena",
        price: 50000,
        type: "realizado",
        date: "2026-12-10",
      }),
      method: "POST" as const,
      headers: new Headers({
        "content-type": "application/json",
        "x-csrf-token": "test-csrf",
      }),
    } as never as Request;

    const response = await POST(request, { params: Promise.resolve({}) } as never);

    expect(response.status).toBe(401);
  });
});
