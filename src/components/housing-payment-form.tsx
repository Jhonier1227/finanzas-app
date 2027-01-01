"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  housingPaymentSchema,
  type HousingPaymentFormData,
} from "@/lib/validations";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { HousingPaymentDto } from "@/lib/api/client";

interface HousingPaymentFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment?: HousingPaymentDto | null;
  /** `file` es opcional: foto de factura/cuota adjunta al pago. */
  onSubmit: (
    data: HousingPaymentFormData,
    file?: File
  ) => Promise<void>;
}

/** Diálogo crear/editar pago de vivienda (fecha + valor + nota + foto opcional). */
export function HousingPaymentForm({
  open,
  onOpenChange,
  payment,
  onSubmit,
}: HousingPaymentFormProps) {
  const isEditing = !!payment;
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  // Ref para revocar el objeto URL y evitar memory leaks.
  const previewUrlRef = useRef<string | null>(null);

  const form = useForm<HousingPaymentFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- incompatibilidad conocida de tipos RHF + Zod 4 (ver AGENTS.md)
    resolver: zodResolver(housingPaymentSchema) as any,
    defaultValues: {
      date: new Date().toISOString().slice(0, 10),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- placeholder vacío para input numérico (ver AGENTS.md)
      amount: undefined as any,
      note: "",
    },
  });

  // Poblar formulario al editar
  useEffect(() => {
    if (payment) {
      form.reset({
        date: payment.date,
        amount: payment.amount,
        note: payment.note ?? "",
      });
    } else {
      form.reset({
        date: new Date().toISOString().slice(0, 10),
        amount: undefined,
        note: "",
      });
    }
  }, [payment, form]);

  const cleanupPreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setSelectedFile(null);
    setPreviewUrl(null);
  }, []);

  // Al abrir o cerrar el diálogo, limpiar estado previo de forma no-síncrona
  // (setTimeout diferido) para evitar cascading renders — regla react-hooks v6:
  // no llamar setState síncronamente dentro del cuerpo de un effect.
  useEffect(() => {
    const timer = setTimeout(() => {
      cleanupPreview();
    }, 0);
    return () => clearTimeout(timer);
  }, [open, cleanupPreview]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      cleanupPreview();
      return;
    }
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreviewUrl(url);
  };

  const removeFile = () => {
    cleanupPreview();
    // Limpiar también el input de archivo
    const input = document.getElementById("housing-invoice-file") as HTMLInputElement | null;
    if (input) input.value = "";
  };

  const submit = async (data: HousingPaymentFormData) => {
    await onSubmit(data, selectedFile ?? undefined);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar pago" : "Registrar pago de vivienda"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(submit)} className="space-y-4 mt-4">
          <Input
            id="housing-date"
            type="date"
            label="Fecha del pago"
            {...form.register("date")}
            error={form.formState.errors.date?.message}
          />

          <Controller
            control={form.control}
            name="amount"
            render={({ field }) => (
              <CurrencyInput
                id="housing-amount"
                label="Valor pagado (COP)"
                placeholder="500.000"
                value={field.value ?? null}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={form.formState.errors.amount?.message}
              />
            )}
          />

          <Input
            id="housing-note"
            label="Nota (opcional)"
            placeholder="Ej: Recibo 123, abono extra..."
            maxLength={200}
            {...form.register("note")}
            error={form.formState.errors.note?.message}
          />

          {/* Foto de factura / cuota (opcional) */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              Foto de la factura o cuota (opcional)
            </label>
            <input
              id="housing-invoice-file"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="block w-full text-sm text-zinc-600 dark:text-zinc-300
                file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0
                file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700
                hover:file:bg-emerald-100 dark:file:bg-emerald-900/30 dark:file:text-emerald-400"
            />
            {selectedFile && (
              <div className="flex items-center gap-3">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Vista previa de la factura"
                    className="w-16 h-16 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700"
                  />
                )}
                <button
                  type="button"
                  onClick={removeFile}
                  className="text-xs text-red-600 dark:text-red-400 hover:underline"
                >
                  Quitar foto
                </button>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                cleanupPreview();
                onOpenChange(false);
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {isEditing ? "Guardar cambios" : "Registrar pago"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
