import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import { existsSync, unlinkSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execSync } from "node:child_process";

describe("DeletionLog - sin cascade", () => {
  let prisma: PrismaClient;
  let testDbPath: string;

  beforeAll(() => {
    // Crear base de datos temporal única para esta suite
    testDbPath = join(tmpdir(), `finanzas-test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
    writeFileSync(testDbPath, ""); // crear archivo vacío
    
    // Aplicar migraciones a la base de datos temporal
    execSync(`npx prisma migrate deploy`, {
      env: { ...process.env, DATABASE_URL: `file:${testDbPath}` },
      stdio: "ignore",
      cwd: process.cwd(),
    });
    
    prisma = new PrismaClient({
      datasources: {
        db: { url: `file:${testDbPath}` },
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  beforeEach(async () => {
    await prisma.deletionLog.deleteMany();
    await prisma.user.deleteMany();
  });

  it("logs persisten tras borrar usuario", async () => {
    const user = await prisma.user.create({
      data: { email: "test@test.com", passwordHash: "x" },
    });
    await prisma.deletionLog.create({
      data: { userId: user.id, result: "success" },
    });

    await prisma.user.delete({ where: { id: user.id } });

    const logs = await prisma.deletionLog.findMany({
      where: { userId: user.id },
    });
    expect(logs).toHaveLength(1); // log persiste
    expect(logs[0].result).toBe("success");
  });

  it("múltiples logs persisten tras borrar usuario", async () => {
    const user = await prisma.user.create({
      data: { email: "test2@test.com", passwordHash: "x" },
    });
    await prisma.deletionLog.createMany({
      data: [
        { userId: user.id, result: "success" },
        { userId: user.id, result: "failed" },
      ],
    });

    await prisma.user.delete({ where: { id: user.id } });

    const logs = await prisma.deletionLog.findMany({
      where: { userId: user.id },
    });
    expect(logs).toHaveLength(2);
  });

  it("permite crear log con userId inexistente (sin FK constraint)", async () => {
    const result = await prisma.deletionLog.create({
      data: { userId: "non-existent-id", result: "success" },
    });
    expect(result.userId).toBe("non-existent-id");
    expect(result.result).toBe("success");
  });
});