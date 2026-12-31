import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { prisma } from "@/lib/db";

describe("DeletionLog - sin cascade", () => {
  beforeEach(async () => {
    await prisma.deletionLog.deleteMany();
    await prisma.user.deleteMany();
  });

  afterEach(async () => {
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