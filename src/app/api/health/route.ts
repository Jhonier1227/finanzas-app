import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** GET /api/health — endpoint público de salud (sin sesión).
 * Devuelve 200 si el servidor está operativo.
 */
export async function GET() {
  return NextResponse.json({ status: "ok", timestamp: new Date().toISOString() });
}
