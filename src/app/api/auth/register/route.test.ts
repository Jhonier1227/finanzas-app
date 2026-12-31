import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// --- Mocks de dependencias del servidor (sin IndexedDB ni BD real) ---
vi.mock("@/lib/sync-service", () => ({
  clearLocalQueueOnAuthError: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      create: vi.fn(),
    },
  },
}));

vi.mock("bcryptjs", () => ({
  default: { hash: vi.fn() },
  hash: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  createSession: vi.fn(),
}));

vi.mock("@/lib/csrf", () => ({
  setCsrfToken: vi.fn(),
}));

vi.mock("@/lib/validations", () => ({
  registerSchema: {
    safeParse: vi.fn(),
  },
}));

vi.mock("@/lib/api", () => ({
  jsonError: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(),
}));

// withErrorHandling como identidad para invocar el handler directo
// y observar si resuelve o rechaza.
vi.mock("@/lib/api-error-handler", () => ({
  withErrorHandling: vi.fn((handler: unknown) => handler),
}));

import { clearLocalQueueOnAuthError } from "@/lib/sync-service";
import { prisma } from "@/lib/db";
import { hash } from "bcryptjs";
import { createSession } from "@/lib/auth/session";
import { setCsrfToken } from "@/lib/csrf";
import { registerSchema } from "@/lib/validations";
import { checkRateLimit } from "@/lib/rate-limit";
import { POST } from "./route";

const mockClearLocalQueue = vi.mocked(clearLocalQueueOnAuthError);
const mockPrismaCreate = vi.mocked(prisma.user.create);
const mockHash = vi.mocked(hash);
const mockCreateSession = vi.mocked(createSession);
const mockSetCsrfToken = vi.mocked(setCsrfToken);
const mockSafeParse = vi.mocked(registerSchema.safeParse);
const mockCheckRateLimit = vi.mocked(checkRateLimit);

function buildRequest(body: unknown): NextRequest {
  return {
    json: async () => body,
    headers: new Headers(),
  } as unknown as NextRequest;
}

describe("POST /api/auth/register — tarea 1 (indexedDB en servidor)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockReturnValue({ allowed: true });
    mockSafeParse.mockReturnValue({
      success: true,
      data: { email: "nuevo@example.com", password: "Password1234" },
    });
    mockHash.mockResolvedValue("hashed-password");
    mockPrismaCreate.mockResolvedValue({ id: "user-1", email: "nuevo@example.com" });
    mockCreateSession.mockResolvedValue(undefined);
    mockSetCsrfToken.mockResolvedValue(undefined);
    // En el servidor IndexedDB no existe: este es el fallo real de la tarea 1.
    mockClearLocalQueue.mockRejectedValue(new ReferenceError("indexedDB is not defined"));
  });

  it("responde 201 al registrar (sin llamar a clearLocalQueueOnAuthError)", async () => {
    const request = buildRequest({ email: "nuevo@example.com", password: "Password1234" });

    const response = await POST(request, { params: Promise.resolve({}) } as never);

    expect(response.status).toBe(201);
    expect(mockPrismaCreate).toHaveBeenCalledTimes(1);
    // Tras la corrección, el servidor no debe tocar IndexedDB al registrar.
    expect(mockClearLocalQueue).not.toHaveBeenCalled();
    expect(NextResponse).toBeDefined();
  });
});
