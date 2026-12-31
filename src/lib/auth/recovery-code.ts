import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";

const CODE_LENGTH = 8; // 8 caracteres alfanuméricos

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/**
 * Genera un código de recuperación aleatorio usando criptografía segura.
 */
function generateCode(): string {
  const CHARS_LEN = CHARS.length;
  // 252 es el múltiplo más grande de 36 <= 256 (36 × 7 = 252).
  // Rechazamos bytes >= 252 para evitar sesgo módulo y obtener distribución uniforme.
  const MAX_BYTE = 252;
  let result = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    let byte: number;
    do {
      byte = randomBytes(1)[0];
    } while (byte >= MAX_BYTE);
    result += CHARS[byte % CHARS_LEN];
  }
  return result;
}

/**
 * Crea un código de recuperación para el usuario.
 * Borra códigos anteriores no usados y crea uno nuevo.
 * Devuelve el código en plano (solo se muestra una vez).
 */
export async function createRecoveryCode(userId: string): Promise<string> {
  const code = generateCode();
  const codeHash = await bcrypt.hash(code, 10);

  // Borrar códigos anteriores no usados del usuario
  await prisma.recoveryCode.deleteMany({
    where: { userId, usedAt: null },
  });

  // Crear nuevo código
  await prisma.recoveryCode.create({
    data: {
      userId,
      codeHash,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    },
  });

  return code;
}

/**
 * Valida y consume un código de recuperación.
 * Retorna el userId si es válido, null si no.
 */
export async function validateAndConsumeRecoveryCode(
  email: string,
  code: string
): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (!user) return null;

  const recoveryCode = await prisma.recoveryCode.findFirst({
    where: {
      userId: user.id,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!recoveryCode) return null;

  const valid = await bcrypt.compare(code, recoveryCode.codeHash);
  if (!valid) return null;

  // Marcar como usado
  await prisma.recoveryCode.update({
    where: { id: recoveryCode.id },
    data: { usedAt: new Date() },
  });

  return user.id;
}

/**
 * Limpia códigos expirados (puede llamarse periódicamente).
 */
export async function cleanupExpiredRecoveryCodes(): Promise<number> {
  const result = await prisma.recoveryCode.deleteMany({
    where: {
      OR: [
        { expiresAt: { lt: new Date() } },
        { usedAt: { not: null } },
      ],
    },
  });
  return result.count;
}