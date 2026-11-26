import { NextResponse, type NextRequest } from "next/server";
import { validateCsrfOrError } from "@/lib/csrf";
import { jsonError } from "@/lib/api";

/**
 * Middleware para validar CSRF en Route Handlers que manejan mutaciones.
 * Uso:
 *   const csrf = await requireCsrf(request);
 *   if (!csrf.valid) return csrf.response;
 */
export async function requireCsrf(request: NextRequest): Promise<{ valid: boolean; response?: NextResponse }> {
  const result = await validateCsrfOrError(request);
  if (!result.valid) {
    return {
      valid: false,
      response: jsonError(result.error ?? "Token CSRF inválido", 403),
    };
  }
  return { valid: true };
}

/**
 * Wrapper para Route Handlers que requieren CSRF.
 * Uso:
 *   export const POST = withCsrf(async (request) => { ... });
 */
export function withCsrf(
  handler: (request: NextRequest) => Promise<NextResponse>
) {
  return async (request: NextRequest) => {
    const csrf = await requireCsrf(request);
    if (!csrf.valid) {
      return csrf.response!;
    }
    return handler(request);
  };
}