import "@testing-library/jest-dom";
import { beforeAll, afterAll, afterEach, vi } from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";

// Mock handlers para API routes
const handlers = [
  // Auth endpoints
  http.post("/api/auth/login", async ({ request }) => {
    const body = await request.json();
    if (body.email === "test@test.com" && body.password === "password123") {
      return HttpResponse.json({ id: "user-1", email: "test@test.com" });
    }
    return HttpResponse.json({ error: "Correo o contraseña incorrectos" }, { status: 401 });
  }),

  http.post("/api/auth/register", async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ id: "user-1", email: body.email }, { status: 201 });
  }),

  http.post("/api/auth/recover", async ({ request }) => {
    const body = await request.json();
    if (body.code === "1105389927") {
      return HttpResponse.json({ ok: true });
    }
    return HttpResponse.json({ error: "Código de verificación incorrecto" }, { status: 401 });
  }),

  http.get("/api/auth/me", () => {
    return HttpResponse.json({
      id: "user-1",
      email: "test@test.com",
      firstName: "Test",
      lastName: "User",
    });
  }),

  http.post("/api/auth/logout", () => {
    return new HttpResponse(null, { status: 204 });
  }),

  // Expenses endpoints
  http.get("/api/expenses", ({ request }) => {
    const url = new URL(request.url);
    const year = url.searchParams.get("year");
    const month = url.searchParams.get("month");

    const mockExpenses = [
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
    ];

    if (year && month) {
      const prefix = `${year}-${String(month).padStart(2, "0")}`;
      return HttpResponse.json(mockExpenses.filter((e) => e.date.startsWith(prefix)));
    }
    return HttpResponse.json(mockExpenses);
  }),

  http.post("/api/expenses", async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ ...body, id: "exp-new" }, { status: 201 });
  }),

  http.patch("/api/expenses/:id", async ({ request, params }) => {
    const body = await request.json();
    return HttpResponse.json({ ...body, id: params.id });
  }),

  http.delete("/api/expenses/:id", () => {
    return new HttpResponse(null, { status: 204 });
  }),

  // Salaries endpoints
  http.get("/api/salaries", ({ request }) => {
    const url = new URL(request.url);
    const year = url.searchParams.get("year");
    const month = url.searchParams.get("month");

    const mockSalaries = [
      { id: "sal-1", year: 2026, month: 1, amount: 3000000 },
      { id: "sal-2", year: 2025, month: 12, amount: 2800000 },
    ];

    if (year && month) {
      return HttpResponse.json(mockSalaries.filter((s) => s.year === Number(year) && s.month === Number(month)));
    }
    if (year) {
      return HttpResponse.json(mockSalaries.filter((s) => s.year === Number(year)));
    }
    return HttpResponse.json(mockSalaries);
  }),

  http.post("/api/salaries", async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ ...body, id: "sal-new" }, { status: 201 });
  }),

  http.patch("/api/salaries/:id", async ({ request, params }) => {
    const body = await request.json();
    return HttpResponse.json({ ...body, id: params.id });
  }),

  http.delete("/api/salaries/:id", () => {
    return new HttpResponse(null, { status: 204 });
  }),

  // Housing endpoints
  http.get("/api/housing/config", () => {
    return HttpResponse.json({ propertyValue: 500000000, updatedAt: new Date().toISOString() });
  }),

  http.put("/api/housing/config", async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ propertyValue: body.propertyValue, updatedAt: new Date().toISOString() });
  }),

  http.get("/api/housing/payments", () => {
    return HttpResponse.json([
      { id: "hp-1", date: "2026-01-01", amount: 2000000, note: "Cuota inicial" },
      { id: "hp-2", date: "2026-02-01", amount: 2000000, note: "Cuota 2" },
    ]);
  }),

  http.post("/api/housing/payments", async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ ...body, id: "hp-new" }, { status: 201 });
  }),

  http.patch("/api/housing/payments/:id", async ({ request, params }) => {
    const body = await request.json();
    return HttpResponse.json({ ...body, id: params.id });
  }),

  http.delete("/api/housing/payments/:id", () => {
    return new HttpResponse(null, { status: 204 });
  }),

  // Import endpoint
  http.post("/api/import", async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json(
      { expensesImported: body.expenses?.length ?? 0, salaryRegistered: !!body.income },
      { status: 201 }
    );
  }),
];

const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => {
  server.resetHandlers();
  vi.clearAllMocks();
});

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
Object.defineProperty(window, "localStorage", { value: localStorageMock });

// Mock IndexedDB (idb) - se mockea en cada test según necesidad

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  redirect: vi.fn(),
}));

// Mock next/headers
vi.mock("next/headers", () => ({
  cookies: () => ({
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  }),
  headers: () => new Headers(),
}));

// Mock lucide-react icons
vi.mock("lucide-react", () => {
  const icons = [
    "Wallet", "LayoutDashboard", "ListFilter", "History", "House", "Sun", "Moon",
    "ChevronLeft", "ChevronRight", "Download", "X", "Wifi", "WifiOff",
    "RefreshCw", "CheckCircle", "LogOut", "UserRound", "History", "House",
    "Trash2", "Edit", "Plus", "Save", "AlertCircle", "Info", "Check",
    "CreditCard", "ShoppingCart", "Home", "Car", "HeartPulse", "GraduationCap",
    "Shirt", "PiggyBank", "MoreHorizontal", "Calendar", "DollarSign",
    "ArrowUpRight", "ArrowDownRight", "Percent", "PieChart", "BarChart2",
    "TrendingUp", "TrendingDown", "FileText", "Image", "Camera", "Upload",
    "Eye", "EyeOff", "Download", "Delete", "Edit2", "PlusCircle", "MinusCircle",
    "AlertTriangle", "CheckCircle2", "XCircle", "HelpCircle", "Info",
    "ChevronDown", "ChevronUp", "Menu", "X", "Search", "Filter",
    "Settings", "User", "LogOut", "Mail", "Lock", "Unlock", "Key",
    "RefreshCw", "RotateCcw", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
  ];

  const mockComponents = {};
  for (const icon of icons) {
    mockComponents[icon] = ({ ...props }: React.SVGProps<SVGSVGElement>) => (
      <svg data-testid={icon.toLowerCase()} {...props} />
    );
  }
  return mockComponents;
});

// Mock recharts
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="responsive-container">{children}</div>,
  PieChart: ({ children }: { children: React.ReactNode }) => <div data-testid="pie-chart">{children}</div>,
  Pie: vi.fn(() => <g data-testid="pie" />),
  Cell: vi.fn(() => <g data-testid="cell" />),
  BarChart: ({ children }: { children: React.ReactNode }) => <div data-testid="bar-chart">{children}</div>,
  Bar: vi.fn(() => <g data-testid="bar" />),
  XAxis: vi.fn(() => <g data-testid="x-axis" />),
  YAxis: vi.fn(() => <g data-testid="y-axis" />),
  CartesianGrid: vi.fn(() => <g data-testid="cartesian-grid" />),
  Tooltip: vi.fn(() => <g data-testid="tooltip" />),
  Legend: vi.fn(() => <g data-testid="legend" />),
  Line: vi.fn(() => <g data-testid="line" />),
}));

// Mock sonner/toast
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    promise: vi.fn(),
  },
  Toaster: () => <div data-testid="toaster" />,
}));

// Mock react-hook-form
vi.mock("react-hook-form", () => ({
  useForm: () => ({
    register: vi.fn(),
    handleSubmit: vi.fn((fn) => fn),
    watch: vi.fn(),
    setValue: vi.fn(),
    getValues: vi.fn(),
    reset: vi.fn(),
    formState: { errors: {}, isSubmitting: false },
  }),
  Controller: ({ render }: { render: (props: any) => React.ReactNode }) => render({ field: { onChange: vi.fn(), onBlur: vi.fn(), value: "" }, fieldState: {} }),
}));

// Mock @hookform/resolvers/zod
vi.mock("@hookform/resolvers/zod", () => ({
  zodResolver: vi.fn(() => ({})),
}));

// Mock zustand
vi.mock("zustand", () => ({
  create: vi.fn((fn) => fn((fn: any) => fn, (fn: any) => fn)),
}));