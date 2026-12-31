import { describe, it, expect } from "vitest";
import {
  incomeSchema,
  expenseSchema,
  expensePatchSchema,
  salarySchema,
  monthQuerySchema,
  registerSchema,
  loginSchema,
  recoverSchema,
  profileSchema,
  housingConfigSchema,
  housingPaymentSchema,
  housingPaymentPatchSchema,
  housingDocumentSchema,
} from "@/lib/validations";

describe("validations.ts — Schemas Zod (cliente + servidor)", () => {
  // --- Income ---
  describe("incomeSchema", () => {
    it("válido: income > 0", () => {
      const result = incomeSchema.safeParse({ income: "3000000" });
      expect(result.success).toBe(true);
      expect(result.data.income).toBe(3000000);
    });

    it("inválido: income ≤ 0", () => {
      const result = incomeSchema.safeParse({ income: "0" });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("El ingreso debe ser mayor a 0");
    });

    it("inválido: income faltante", () => {
      const result = incomeSchema.safeParse({});
      expect(result.success).toBe(false);
    });
  });

  // --- Expense (creación) ---
  describe("expenseSchema", () => {
    const validExpense = {
      category: "Alimentación",
      productName: "Supermercado",
      description: "Compra semanal",
      price: 150000,
      type: "realizado",
      date: "2026-01-15",
    };

    it("válido: todos los campos correctos", () => {
      const result = expenseSchema.safeParse(validExpense);
      expect(result.success).toBe(true);
      expect(result.data.description).toBe("Compra semanal");
    });

    it("válido: description opcional se pone como default ''", () => {
      const { description, ...rest } = validExpense;
      const result = expenseSchema.safeParse(rest);
      expect(result.success).toBe(true);
      expect(result.data.description).toBe("");
    });

    it("inválido: category fuera de enum", () => {
      const result = expenseSchema.safeParse({ ...validExpense, category: "Inexistente" });
      expect(result.success).toBe(false);
    });

    it("inválido: productName vacío", () => {
      const result = expenseSchema.safeParse({ ...validExpense, productName: "" });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Escribe el nombre del producto o servicio");
    });

    it("inválido: productName > 100 chars", () => {
      const result = expenseSchema.safeParse({ ...validExpense, productName: "a".repeat(101) });
      expect(result.success).toBe(false);
      // Zod v4: "Too big: expected string to have <=100 characters"
      expect(result.error.issues[0].message).toContain("100");
    });

    it("válido: price 150000", () => {
      const result = expenseSchema.safeParse({ ...validExpense, price: 150000 });
      expect(result.success).toBe(true);
      expect(result.data.price).toBe(150000);
    });

    it("inválido: price null", () => {
      const result = expenseSchema.safeParse({ ...validExpense, price: null });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Escribe el precio");
    });

    it("inválido: price vacío", () => {
      const result = expenseSchema.safeParse({ ...validExpense, price: "" });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Escribe el precio");
    });

    it("inválido: price 0", () => {
      const result = expenseSchema.safeParse({ ...validExpense, price: 0 });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("El precio debe ser mayor a 0");
    });

    it("inválido: price con decimales", () => {
      const result = expenseSchema.safeParse({ ...validExpense, price: 10.5 });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Escribe un número entero");
    });

    it("inválido: type fuera de enum", () => {
      const result = expenseSchema.safeParse({ ...validExpense, type: "otro" });
      expect(result.success).toBe(false);
    });

    it("inválido: date formato incorrecto", () => {
      const result = expenseSchema.safeParse({ ...validExpense, date: "15/01/2026" });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("La fecha debe tener formato AAAA-MM-DD");
    });

    it("inválido: date formato correcto pero día inválido (Zod no valida calendario)", () => {
      // Zod solo valida regex, no calendario real
      const result = expenseSchema.safeParse({ ...validExpense, date: "2026-13-45" });
      expect(result.success).toBe(true); // pasa regex
    });
  });

  // --- Expense PATCH (sin defaults) ---
  describe("expensePatchSchema", () => {
    it("válido: campos parciales", () => {
      const result = expensePatchSchema.safeParse({ price: 200000 });
      expect(result.success).toBe(true);
      expect(result.data.price).toBe(200000);
    });

    it("no aplica default a description (parcial)", () => {
      const result = expensePatchSchema.safeParse({ category: "Transporte" });
      expect(result.success).toBe(true);
      expect(result.data.description).toBeUndefined(); // no default en partial
    });

    it("inválido: price ≤ 0 si se envía", () => {
      const result = expensePatchSchema.safeParse({ price: 0 });
      expect(result.success).toBe(false);
    });

    it("inválido: price con decimales", () => {
      const result = expensePatchSchema.safeParse({ price: 10.5 });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Escribe un número entero");
    });

    it("inválido: price null", () => {
      const result = expensePatchSchema.safeParse({ price: null });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Escribe el precio");
    });

    it("inválido: price undefined (campo omitido en partial)", () => {
      // En un partial, undefined significa "no enviado", no se valida
      const result = expensePatchSchema.safeParse({ category: "Alimentación" });
      expect(result.success).toBe(true);
    });
  });

  // --- Salary ---
  describe("salarySchema", () => {
    const validSalary = { year: "2026", month: "1", amount: "3000000" };

    it("válido: todos los campos correctos", () => {
      const result = salarySchema.safeParse(validSalary);
      expect(result.success).toBe(true);
      expect(result.data.year).toBe(2026);
      expect(result.data.month).toBe(1);
      expect(result.data.amount).toBe(3000000);
    });

    it("inválido: year < 2000", () => {
      const result = salarySchema.safeParse({ ...validSalary, year: "1999" });
      expect(result.success).toBe(false);
    });

    it("inválido: year > 2100", () => {
      const result = salarySchema.safeParse({ ...validSalary, year: "2101" });
      expect(result.success).toBe(false);
    });

    it("inválido: month < 1", () => {
      const result = salarySchema.safeParse({ ...validSalary, month: "0" });
      expect(result.success).toBe(false);
    });

    it("inválido: month > 12", () => {
      const result = salarySchema.safeParse({ ...validSalary, month: "13" });
      expect(result.success).toBe(false);
    });

    it("inválido: amount ≤ 0", () => {
      const result = salarySchema.safeParse({ ...validSalary, amount: "0" });
      expect(result.success).toBe(false);
    });

    it("inválido: amount no entero", () => {
      const result = salarySchema.safeParse({ ...validSalary, amount: "1000.5" });
      expect(result.success).toBe(false);
    });
  });

  // --- Month Query ---
  describe("monthQuerySchema", () => {
    it("válido: solo year", () => {
      const result = monthQuerySchema.safeParse({ year: "2026" });
      expect(result.success).toBe(true);
      expect(result.data.year).toBe(2026);
      expect(result.data.month).toBeUndefined();
    });

    it("válido: year + month", () => {
      const result = monthQuerySchema.safeParse({ year: "2026", month: "1" });
      expect(result.success).toBe(true);
      expect(result.data.month).toBe(1);
    });

    it("válido: sin parámetros", () => {
      const result = monthQuerySchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it("inválido: month < 1", () => {
      const result = monthQuerySchema.safeParse({ month: "0" });
      expect(result.success).toBe(false);
    });

    it("inválido: month > 12", () => {
      const result = monthQuerySchema.safeParse({ month: "13" });
      expect(result.success).toBe(false);
    });
  });

  // --- Auth: Register / Login ---
  describe("registerSchema / loginSchema", () => {
    const validAuth = { email: "TEST@EJEMPLO.COM", password: "password123", dataPolicyAccepted: true };

    it("válido: email normalizado a minúsculas + password ≥ 8", () => {
      const result = registerSchema.safeParse(validAuth);
      expect(result.success).toBe(true);
      expect(result.data.email).toBe("test@ejemplo.com");
    });

    it("inválido: email formato incorrecto", () => {
      const result = registerSchema.safeParse({ ...validAuth, email: "no-email" });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Correo inválido");
    });

    it("inválido: password < 8 chars", () => {
      const result = registerSchema.safeParse({ ...validAuth, password: "1234567" });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Mínimo 8 caracteres");
    });

    it("inválido: password > 72 chars", () => {
      const result = registerSchema.safeParse({ ...validAuth, password: "a".repeat(73) });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Máximo 72 caracteres");
    });

    it("loginSchema solo valida email y password (sin dataPolicyAccepted)", () => {
      const validLogin = { email: "TEST@EJEMPLO.COM", password: "password123" };
      const result = loginSchema.safeParse(validLogin);
      expect(result.success).toBe(true);
      expect(result.data.email).toBe("test@ejemplo.com");
    });

    it("registerSchema requiere dataPolicyAccepted: true", () => {
      const result = registerSchema.safeParse({ ...validAuth, dataPolicyAccepted: true });
      expect(result.success).toBe(true);
    });

    it("registerSchema falla sin dataPolicyAccepted", () => {
      const result = registerSchema.safeParse({ email: "test@test.com", password: "password123" });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Debes aceptar la política de datos para crear tu cuenta");
    });
  });

  // --- Recover ---
  describe("recoverSchema", () => {
    const validRecover = { email: "test@test.com", code: "1105389927", newPassword: "nuevapass123" };

    it("válido: todos los campos correctos", () => {
      const result = recoverSchema.safeParse(validRecover);
      expect(result.success).toBe(true);
      expect(result.data.email).toBe("test@test.com");
    });

    it("inválido: code vacío", () => {
      const result = recoverSchema.safeParse({ ...validRecover, code: "" });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("El código de verificación es obligatorio");
    });

    it("inválido: newPassword < 8", () => {
      const result = recoverSchema.safeParse({ ...validRecover, newPassword: "123" });
      expect(result.success).toBe(false);
    });
  });

  // --- Profile ---
  describe("profileSchema", () => {
    it("válido: solo firstName", () => {
      const result = profileSchema.safeParse({ firstName: "Juan" });
      expect(result.success).toBe(true);
      expect(result.data.firstName).toBe("Juan");
    });

    it("válido: solo lastName", () => {
      const result = profileSchema.safeParse({ lastName: "Pérez" });
      expect(result.success).toBe(true);
    });

    it("válido: ambos", () => {
      const result = profileSchema.safeParse({ firstName: "Juan", lastName: "Pérez" });
      expect(result.success).toBe(true);
    });

    it("válido: strings vacíos (se convierten a undefined en el handler, no aquí)", () => {
      const result = profileSchema.safeParse({ firstName: "", lastName: "" });
      expect(result.success).toBe(true);
      expect(result.data.firstName).toBe("");
      expect(result.data.lastName).toBe("");
    });

    it("inválido: firstName > 60 chars", () => {
      const result = profileSchema.safeParse({ firstName: "a".repeat(61) });
      expect(result.success).toBe(false);
    });
  });

  // --- Housing Config ---
  describe("housingConfigSchema", () => {
    it("válido: propertyValue > 0", () => {
      const result = housingConfigSchema.safeParse({ propertyValue: "500000000" });
      expect(result.success).toBe(true);
      expect(result.data.propertyValue).toBe(500000000);
    });

    it("inválido: propertyValue ≤ 0", () => {
      const result = housingConfigSchema.safeParse({ propertyValue: "0" });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("El valor del inmueble debe ser mayor a 0");
    });

    it("inválido: no entero", () => {
      const result = housingConfigSchema.safeParse({ propertyValue: "1000.5" });
      expect(result.success).toBe(false);
    });
  });

  // --- Housing Payment ---
  describe("housingPaymentSchema", () => {
    const validPayment = { date: "2026-01-01", amount: "2000000", note: "Cuota inicial" };

    it("válido: todos los campos", () => {
      const result = housingPaymentSchema.safeParse(validPayment);
      expect(result.success).toBe(true);
      expect(result.data.note).toBe("Cuota inicial");
    });

    it("válido: note opcional se pone como default ''", () => {
      const { note, ...rest } = validPayment;
      const result = housingPaymentSchema.safeParse(rest);
      expect(result.success).toBe(true);
      expect(result.data.note).toBe("");
    });

    it("inválido: date formato incorrecto", () => {
      const result = housingPaymentSchema.safeParse({ ...validPayment, date: "01/01/2026" });
      expect(result.success).toBe(false);
    });

    it("inválido: amount ≤ 0", () => {
      const result = housingPaymentSchema.safeParse({ ...validPayment, amount: "0" });
      expect(result.success).toBe(false);
    });

    it("inválido: note > 200 chars", () => {
      const result = housingPaymentSchema.safeParse({ ...validPayment, note: "a".repeat(201) });
      expect(result.success).toBe(false);
    });
  });

  // --- Housing Payment PATCH ---
  describe("housingPaymentPatchSchema", () => {
    it("válido: campos parciales", () => {
      const result = housingPaymentPatchSchema.safeParse({ amount: "2500000" });
      expect(result.success).toBe(true);
      expect(result.data.amount).toBe(2500000);
    });

    it("no aplica default a note (parcial)", () => {
      const result = housingPaymentPatchSchema.safeParse({ date: "2026-02-01" });
      expect(result.success).toBe(true);
      expect(result.data.note).toBeUndefined();
    });
  });

  // --- Housing Document ---
  describe("housingDocumentSchema", () => {
    const validDoc = { fileName: "factura.jpg", mimeType: "image/jpeg", data: "base64string..." };

    it("válido: todos los campos", () => {
      const result = housingDocumentSchema.safeParse(validDoc);
      expect(result.success).toBe(true);
    });

    it("inválido: fileName vacío", () => {
      const result = housingDocumentSchema.safeParse({ ...validDoc, fileName: "" });
      expect(result.success).toBe(false);
    });

    it("inválido: mimeType no imagen", () => {
      const result = housingDocumentSchema.safeParse({ ...validDoc, mimeType: "application/pdf" });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe("Solo se permiten archivos de imagen");
    });

    it("inválido: data vacío", () => {
      const result = housingDocumentSchema.safeParse({ ...validDoc, data: "" });
      expect(result.success).toBe(false);
    });
  });
});