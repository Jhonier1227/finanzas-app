"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Shield } from "lucide-react";
import Link from "next/link";
import { notify } from "@/lib/notify";
import { profileApi } from "@/lib/api/client";

const consentSchema = z.object({
  accepted: z.boolean().refine((val) => val === true, {
    message: "Debes aceptar la política de datos para continuar",
  }),
});

type ConsentFormData = z.infer<typeof consentSchema>;

interface PolicyConsentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAccepted: () => void;
  onLogout: () => void;
}

export function PolicyConsentDialog({
  open,
  onOpenChange,
  onAccepted,
  onLogout,
}: PolicyConsentDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<ConsentFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- zodResolver + RHF + Zod 4 incompatibilidad de tipos conocida
    resolver: zodResolver(consentSchema) as any,
    defaultValues: { accepted: false },
  });

  const onSubmit = async (data: ConsentFormData) => {
    if (!data.accepted) return;

    setSubmitting(true);
    setServerError(null);
    try {
      await profileApi.consent();
      notify("Política de datos aceptada correctamente");
      onAccepted();
      onOpenChange(false);
    } catch (e) {
      const err = e as { message?: string };
      setServerError(err?.message ?? "No se pudo guardar la aceptación. Intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] p-6 space-y-5">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <Shield className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Aceptación de la Política de Datos
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            Antes de continuar, debes aceptar nuestra Política de Datos. Esta acción es
            obligatoria para poder usar la aplicación y garantiza que entiendes qué
            datos se guardan y cómo se usan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            La aplicación guarda: tu cuenta (correo, hash de contraseña, nombre opcional),
            sueldos mensuales, gastos (categoría, importe, fecha, tipo), datos de vivienda
            (valor, pagos, fotos opcionales) y el registro de esta aceptación.
          </p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Los datos se usan <strong>solo</strong> para mostrarte resúmenes, gráficos y
            sincronización entre tus dispositivos. No se venden, no se usan para publicidad
            ni se comparten con terceros.
          </p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Puedes consultar la política completa, ejercer tus derechos (acceso, rectificación,
            supresión) o eliminar tu cuenta en cualquier momento.
          </p>
          <Link
            href="/politica-de-datos"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-emerald-600 hover:underline"
          >
            Leer Política de datos completa →
          </Link>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="flex items-start gap-2">
            <input
              type="checkbox"
              id="consentAccepted"
              {...form.register("accepted")}
              className="mt-1 h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-2 focus:ring-emerald-500"
              required
            />
            <label htmlFor="consentAccepted" className="text-sm text-zinc-700 dark:text-zinc-300">
              He leído y acepto la <Link href="/politica-de-datos" target="_blank" rel="noopener noreferrer" className="underline text-emerald-600 hover:text-emerald-500">Política de datos</Link>
            </label>
          </div>

          {form.formState.errors.accepted && (
            <p className="text-sm text-red-600 dark:text-red-400">
              {form.formState.errors.accepted.message}
            </p>
          )}

          {serverError && (
            <p className="text-sm text-red-600 dark:text-red-400">{serverError}</p>
          )}

          <DialogFooter className="justify-end space-x-3 pt-4 border-t border-zinc-200 dark:border-zinc-700">
            <Button
              type="button"
              variant="ghost"
              onClick={onLogout}
              disabled={submitting}
              className="w-full"
            >
              Cerrar sesión
            </Button>
            <Button type="submit" disabled={submitting} className="min-h-[44px]">
              {submitting ? "Guardando…" : "Aceptar y continuar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}