import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextResponse } from "next/server";

// Mock modules
vi.mock("@/lib/db", () => ({
  prisma: {
    expense: {
      create: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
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

// Import mocked modules
import * as authSession from "@/lib/auth/session";
import * as csrfMiddleware from "@/lib/api/csrf-middleware";
import * as validations from "@/lib/validations";
import * as db from "@/lib/db";
import { POST } from "./route";

const mockGetCurrentUserId = vi.mocked(authSession.getSessionUserId);
const mockRequireCsrf = vi.mocked(csrfMiddleware.requireCsrf);
const mockExpenseSchema = vi.mocked(validations.expenseSchema);
const mockPrisma = vi.mocked(db.prisma);

describe("POST /api/expenses — integración", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Simular usuario autenticado
    mockGetCurrentUserId.mockResolvedValue("user-1");
    // Simular CSRF válido
    mockRequireCsrf.mockResolvedValue({ valid: true });
    // Simular usuario con política aceptada
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      dataPolicyAcceptedAt: new Date().toISOString(),
      dataPolicyVersion: "1.0",
    });
    // Schema parse exitoso
    mockExpenseSchema.safeParse.mockReturnValue({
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
    mockPrisma.expense.create.mockResolvedValue({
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
    mockGetCurrentUserId.mockResolvedValue(null);
    mockRequireCsrf.mockResolvedValue({ valid: true });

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