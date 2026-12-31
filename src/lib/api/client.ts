import type { Expense } from "@/types";
import type { ExpenseFormData, SalaryFormData } from "@/lib/validations";

/**
 * Capa de cliente para la API (T3.1).
 * - Tipada: las respuestas usan los DTOs del dominio.
 * - Si el servidor responde 401, se redirige a /login (sesión vencida).
 * - El resto de errores lanzan ApiError con el mensaje del servidor (español).
 */

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface SalaryDto {
  id: string;
  year: number;
  month: number;
  amount: number;
}

export interface ImportResult {
  expensesImported: number;
  salaryRegistered: boolean;
}

/** Respuesta paginada de un listado. */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface ProfileDto {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  dataPolicyAcceptedAt: string | null;
  dataPolicyVersion: string | null;
}

export interface HousingConfigDto {
  propertyValue: number;
  updatedAt: string;
}

export interface HousingPaymentDto {
  id: string;
  date: string;
  amount: number;
  note: string;
}

export interface HousingDocumentDto {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  /** base64 de la imagen — solo presente en GET individual, no en listados. */
  data?: string;
}

/**
 * Lee el token CSRF de la cookie finanzas_csrf (solo en cliente/navegador).
 */
function getCsrfCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    /(?:^|; )finanzas_csrf=([^;]*)/
  );
  return match ? decodeURIComponent(match[1]) : null;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };

  // Para peticiones mutantes (POST/PATCH/DELETE), enviar token CSRF desde cookie
  const method = (options.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const csrfToken = getCsrfCookie();
    if (csrfToken) {
      headers["x-csrf-token"] = csrfToken;
    }
  }

  // Timeout de 15 segundos para peticiones GET (imágenes base64 grandes), 10s para otras
  const timeoutMs = method === "GET" ? 15000 : 10000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(path, {
      headers,
      ...options,
      signal: controller.signal,
    });
  } catch (e) {
    clearTimeout(timeoutId);
    if (e instanceof DOMException && e.name === "AbortError") {
      throw new ApiError("Tiempo de espera agotado. Intenta de nuevo.", 408);
    }
    throw e;
  }
  clearTimeout(timeoutId);

  if (res.status === 401) {
    // Sesión inexistente o vencida: de vuelta al login (RNF-14).
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new ApiError("Sesión no válida", 401);
  }

  if (res.status === 204) return undefined as T;

  const body = await res.json().catch(() => null);

  if (!res.ok) {
    throw new ApiError(
      body?.error ?? `Error del servidor (HTTP ${res.status})`,
      res.status
    );
  }

  return body as T;
}

function monthQuery(year?: number, month?: number): string {
  const params = new URLSearchParams();
  if (year !== undefined) params.set("year", String(year));
  if (month !== undefined) params.set("month", String(month));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export const expensesApi = {
  list: (
    year?: number,
    month?: number,
    page?: number,
    limit?: number
  ) =>
    request<PaginatedResponse<Expense>>(
      `/api/expenses${monthQuery(year, month)}${page && limit ? `&page=${page}&limit=${limit}` : ""}`
    ),
  create: (data: ExpenseFormData) =>
    request<Expense>("/api/expenses", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<ExpenseFormData>) =>
    request<Expense>(`/api/expenses/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  remove: (id: string) =>
    request<void>(`/api/expenses/${id}`, { method: "DELETE" }),
};

export const salariesApi = {
  list: (
    year?: number,
    month?: number,
    page?: number,
    limit?: number
  ) =>
    request<SalaryDto[]>(
      `/api/salaries${monthQuery(year, month)}${page && limit ? `&page=${page}&limit=${limit}` : ""}`
    ),
  /** Upsert: crea o actualiza el sueldo del mes/año indicado. */
  save: (data: SalaryFormData) =>
    request<SalaryDto>("/api/salaries", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

export const profileApi = {
  /** Perfil del usuario actual (correo + nombre y apellido). */
  me: () => request<ProfileDto>("/api/auth/me"),
  update: (data: { firstName?: string; lastName?: string }) =>
    request<ProfileDto>("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  /** Acepta la política de datos (POST /api/auth/consent). */
  consent: () =>
    request<{ ok: true }>("/api/auth/consent", {
      method: "POST",
      body: JSON.stringify({ accepted: true }),
    }),
  /** Elimina la cuenta y todos sus datos (irreversible). */
  remove: () =>
    request<{ ok: true }>("/api/auth/me", { method: "DELETE" }),
};

export const importApi = {
  /** Importa una sola vez los datos guardados en localStorage (RF-24). */
  send: (data: { income?: number; expenses?: ExpenseFormData[] }) =>
    request<ImportResult>("/api/import", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

export const housingApi = {
  /** Valor del inmueble (null si aún no se configuró). */
  getConfig: () => request<HousingConfigDto | null>("/api/housing/config"),
  saveConfig: (propertyValue: number) =>
    request<HousingConfigDto>("/api/housing/config", {
      method: "PUT",
      body: JSON.stringify({ propertyValue }),
    }),
  list: (page?: number, limit?: number) =>
    request<HousingPaymentDto[]>(
      `/api/housing/payments${page && limit ? `?page=${page}&limit=${limit}` : ""}`
    ),
  create: (data: { date: string; amount: number; note?: string }) =>
    request<HousingPaymentDto>("/api/housing/payments", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<{ date: string; amount: number; note: string }>) =>
    request<HousingPaymentDto>(`/api/housing/payments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  remove: (id: string) =>
    request<void>(`/api/housing/payments/${id}`, { method: "DELETE" }),
};

export const housingDocumentApi = {
  /** Metadatos de los documentos de un pago (sin el blob base64). */
  list: (paymentId: string) =>
    request<HousingDocumentDto[]>(
      `/api/housing/payments/${paymentId}/documents`
    ),
  /** Documento completo con imagen base64 (para ver/descargar). */
  get: (paymentId: string, docId: string) =>
    request<HousingDocumentDto>(
      `/api/housing/payments/${paymentId}/documents/${docId}`
    ),
  /** Sube una foto (base64 en JSON). */
  create: (paymentId: string, data: { fileName: string; mimeType: string; data: string }) =>
    request<HousingDocumentDto>(`/api/housing/payments/${paymentId}/documents`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  /** Elimina un documento adjunto. */
  remove: (paymentId: string, docId: string) =>
    request<void>(
      `/api/housing/payments/${paymentId}/documents/${docId}`,
      { method: "DELETE" }
    ),
};
