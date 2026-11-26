// Test fixtures — centraliza datos de prueba para no hardcodear credenciales
export const testFixtures = {
  user: {
    email: "test@test.com",
    password: "password123",
    id: "user-1",
    firstName: "Test",
    lastName: "User",
  },
  recoveryCode: "3205ba14868fd930e0f53d60032e5c2c",
  expenses: [
    {
      id: "exp-1",
      category: "Alimentación",
      productName: "Supermercado",
      description: "Compra semanal",
      price: 150000,
      type: "realizado",
      date: "2026-01-15",
    },
    {
      id: "exp-2",
      category: "Transporte",
      productName: "Gasolina",
      description: "",
      price: 80000,
      type: "planificado",
      date: "2026-01-20",
    },
  ],
  salaries: [
    { id: "sal-1", year: 2026, month: 1, amount: 3000000 },
    { id: "sal-2", year: 2025, month: 12, amount: 2800000 },
  ],
  housing: {
    propertyValue: 500000000,
    payments: [
      { id: "hp-1", date: "2026-01-01", amount: 2000000, note: "Cuota inicial" },
      { id: "hp-2", date: "2026-02-01", amount: 2000000, note: "Cuota 2" },
    ],
  },
} as const;