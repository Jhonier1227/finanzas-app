/**
 * Wrapper para Route Handlers que captura errores no manejados y devuelve
 * una respuesta genérica sin stacktraces ni datos internos.
 *
 * Uso:
 *   export const POST = withErrorHandling(async (request) => { ... });
 */

import { NextResponse, type NextRequest } from "next/server";
import { logSecurityEvent } from "@/lib/security-logger";

export type RouteContext = {
  params: Promise<Record<string, string>>;
};

export type RouteHandler = (
  request: NextRequest,
  context: RouteContext
) => Promise<NextResponse>;

export function withErrorHandling(handler: RouteHandler): RouteHandler {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      // Loguear el error interno sin exponerlo al cliente
      const errMsg = error instanceof Error ? error.message : String(error);
      const errStack =
        process.env.NODE_ENV === "development" && error instanceof Error
          ? error.stack
          : undefined;
      logSecurityEvent("UNAUTHORIZED_ACCESS", {
        details: {
          error: errMsg,
          stack: errStack,
        },
      });

      return NextResponse.json(
        { error: "Error interno del servidor" },
        { status: 500 }
      );
    }
  };
}
