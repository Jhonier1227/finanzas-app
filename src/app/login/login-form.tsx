"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, registerSchema, recoverSchema, type LoginFormData, type RegisterFormData, type RecoverFormData } from "@/lib/validations";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Mode = "login" | "register" | "recover";

export function LoginForm() {
  const [mode, setMode] = useState<Mode>("login");
  const [serverError, setServerError] = useState<string | null>(null);
  const [recoverOk, setRecoverOk] = useState(false);

  // Login usa loginSchema (solo email + password)
  const loginForm = useForm<LoginFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- incompatibilidad conocida de tipos RHF + Zod 4 (ver AGENTS.md)
    resolver: zodResolver(loginSchema) as any,
    defaultValues: { email: "", password: "" },
  });

  // Registro usa registerSchema (email + password + dataPolicyAccepted)
  const registerForm = useForm<RegisterFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- incompatibilidad conocida de tipos RHF + Zod 4 (ver AGENTS.md)
    resolver: zodResolver(registerSchema) as any,
    defaultValues: { email: "", password: "", dataPolicyAccepted: false },
  });

  // Seleccionar el formulario correcto según el modo
  const form = mode === "register" ? registerForm : loginForm;

  const onSubmit = async (data: LoginFormData | RegisterFormData) => {
    setServerError(null);
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setServerError(body?.error ?? "Ocurrió un error, intenta de nuevo");
      return;
    }

    // Auto-login (registro) o login: la cookie ya quedó fijada por el servidor.
    window.location.assign("/");
  };

  if (mode === "recover") {
    return (
      <RecoverForm
        onDone={() => {
          setRecoverOk(true);
          setMode("login");
          loginForm.reset();
        }}
        onBack={() => {
          setMode("login");
          setServerError(null);
        }}
      />
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} method="POST" className="space-y-4">
      <Input
        id="email"
        type="email"
        label="Correo electrónico"
        placeholder="tu@correo.com"
        autoComplete="email"
        {...(mode === "register" ? registerForm.register("email") : loginForm.register("email"))}
        error={mode === "register" ? registerForm.formState.errors.email?.message : loginForm.formState.errors.email?.message}
      />

      <Input
        id="password"
        type="password"
        label={mode === "register" ? "Contraseña (mínimo 8 caracteres)" : "Contraseña"}
        placeholder="••••••••"
        autoComplete={mode === "register" ? "new-password" : "current-password"}
        {...(mode === "register" ? registerForm.register("password") : loginForm.register("password"))}
        error={mode === "register" ? registerForm.formState.errors.password?.message : loginForm.formState.errors.password?.message}
      />

      {mode === "register" && (
        <div className="flex items-start gap-2">
          <input
            type="checkbox"
            id="dataPolicyAccepted"
            {...registerForm.register("dataPolicyAccepted")}
            className="mt-1 h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-2 focus:ring-emerald-500"
            required
          />
          <label htmlFor="dataPolicyAccepted" className="text-sm text-zinc-700 dark:text-zinc-300">
            Autorizo el tratamiento de mis datos según la
            <a href="/politica-de-datos" target="_blank" rel="noopener noreferrer" className="underline text-emerald-600 hover:text-emerald-500">
              Política de datos
            </a>
          </label>
        </div>
      )}

      {serverError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/30 dark:text-red-400">
          {serverError}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting
          ? "Un momento..."
          : mode === "login"
            ? "Iniciar sesión"
            : "Crear cuenta"}
      </Button>

      <button
        type="button"
        onClick={() => {
          setMode(mode === "login" ? "register" : "login");
          setServerError(null);
          form.reset();
        }}
        className="w-full text-center text-sm text-zinc-500 hover:text-emerald-600 transition-colors cursor-pointer dark:text-zinc-400 dark:hover:text-emerald-400"
      >
        {mode === "login"
          ? "¿No tienes cuenta? Regístrate"
          : "¿Ya tienes cuenta? Inicia sesión"}
      </button>

      {mode === "login" && (
        <button
          type="button"
          onClick={() => {
            setMode("recover");
            setServerError(null);
          }}
          className="w-full text-center text-sm text-zinc-500 hover:text-emerald-600 transition-colors cursor-pointer dark:text-zinc-400 dark:hover:text-emerald-400"
        >
          ¿Olvidaste tu contraseña? Recupérala con tu código
        </button>
      )}

      {recoverOk && mode === "login" && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
          Contraseña actualizada. Inicia sesión con la nueva.
        </p>
      )}
    </form>
  );
}

/** Formulario de recuperación: correo + código de verificación + contraseña nueva. */
function RecoverForm({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<RecoverFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- incompatibilidad conocida de tipos RHF + Zod 4 (ver AGENTS.md)
    resolver: zodResolver(recoverSchema) as any,
    defaultValues: { email: "", code: "", newPassword: "" },
  });

  const onSubmit = async (data: RecoverFormData) => {
    setServerError(null);
    const res = await fetch("/api/auth/recover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setServerError(body?.error ?? "Ocurrió un error, intenta de nuevo");
      return;
    }

    onDone();
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} method="POST" className="space-y-4">
      <Input
        id="recover-email"
        type="email"
        label="Correo electrónico"
        placeholder="tu@correo.com"
        autoComplete="email"
        {...form.register("email")}
        error={form.formState.errors.email?.message}
      />

      <Input
        id="recover-code"
        type="text"
        label="Código de verificación"
        placeholder="Tu código personal"
        autoComplete="off"
        {...form.register("code")}
        error={form.formState.errors.code?.message}
      />

      <Input
        id="recover-password"
        type="password"
        label="Contraseña nueva (mínimo 8 caracteres)"
        placeholder="••••••••"
        autoComplete="new-password"
        {...form.register("newPassword")}
        error={form.formState.errors.newPassword?.message}
      />

      {serverError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/30 dark:text-red-400">
          {serverError}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "Un momento..." : "Cambiar contraseña"}
      </Button>

      <button
        type="button"
        onClick={onBack}
        className="w-full text-center text-sm text-zinc-500 hover:text-emerald-600 transition-colors cursor-pointer dark:text-zinc-400 dark:hover:text-emerald-400"
      >
        Volver a iniciar sesión
      </button>
    </form>
  );
}
