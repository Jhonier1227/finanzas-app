import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { clearLocalQueueOnAuthError } from "@/lib/sync-service";

export const SESSION_COOKIE = "finanzas_session";
const SESSION_TTL_DAYS = 30;

/**
 * Crea una sesión en BD y la fija como cookie httpOnly en la respuesta.
 * Solo se puede llamar desde un Route Handler.
 *
 * Nota: `secure: true` solo en producción (HTTPS via Tailscale Funnel/Cloudflare).
 * En desarrollo/HTTP (LAN/Tailscale) debe ser `false` para que la cookie se envíe.
 */
export async function createSession(userId: string): Promise<void> {
  const id = randomBytes(32).toString("hex");
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  );
  await prisma.session.create({ data: { id, userId, expiresAt } });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
    secure: process.env.SESSION_COOKIE_SECURE === "true" || process.env.NODE_ENV === "production",
  });
}

/** Destruye la sesión actual (fila en BD + cookie). */
export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const id = cookieStore.get(SESSION_COOKIE)?.value;
  if (id) {
    await prisma.session.deleteMany({ where: { id } });
  }
  cookieStore.delete(SESSION_COOKIE);
  // Limpiar IndexedDB para evitar que operaciones pendientes de la cuenta anterior
  // se sincronicen con la nueva cuenta
  await clearLocalQueueOnAuthError();
}

/**
 * Devuelve el userId de la sesión actual o null.
 * Incluye limpieza perezosa (T2.8): al encontrar una sesión expirada,
 * borra de una vez todas las vencidas.
 */
export async function getSessionUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const id = cookieStore.get(SESSION_COOKIE)?.value;
  if (!id) return null;

  const session = await prisma.session.findUnique({
    where: { id },
    select: { userId: true, expiresAt: true },
  });
  if (!session) return null;

  if (session.expiresAt <= new Date()) {
    await prisma.session.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    return null;
  }

  return session.userId;
}
