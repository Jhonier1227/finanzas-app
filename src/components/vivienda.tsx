"use client";

import { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  housingConfigSchema,
  type HousingConfigFormData,
  type HousingPaymentFormData,
} from "@/lib/validations";
import {
  housingApi,
  housingDocumentApi,
  ApiError,
  type HousingPaymentDto,
  type HousingDocumentDto,
} from "@/lib/api/client";
import { notify } from "@/lib/notify";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  totalPagadoVivienda,
  restanteVivienda,
  porcentajeVivienda,
} from "@/lib/calculations";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Button } from "@/components/ui/button";
import { HousingPaymentForm } from "@/components/housing-payment-form";
import { HousePlus, Download, Image, Pencil, Plus, Trash2, FileText } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/**
 * Módulo Vivienda VIS: valor del inmueble + registro libre de pagos.
 * Independiente del dashboard mensual: aquí se lleva el acumulado personal
 * (cuánto se ha pagado y cuánto resta), con fechas pasadas para el saldo inicial.
 */
export function Vivienda() {
  const [data, setData] = useState<{
    propertyValue: number | null;
    payments: HousingPaymentDto[];
    documents: Record<string, HousingDocumentDto[]>; // paymentId -> documentos adjuntos
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HousingPaymentDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HousingPaymentDto | null>(null);
  // Panel lateral de detalles de un pago
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsPayment, setDetailsPayment] = useState<HousingPaymentDto | null>(null);
  const [detailsDocs, setDetailsDocs] = useState<{ id: string; fileName: string; mimeType: string; dataUrl: string }[]>([]);

  // Carga inicial y recargas (mismo patrón que Historial: sin setState
  // síncrono en el effect, solo dentro de la tarea async con cancelación).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [config, list] = await Promise.all([
          housingApi.getConfig(),
          housingApi.list(),
        ]);

        // Cargar documentos adjuntos de cada pago
        const documents: Record<string, HousingDocumentDto[]> = {};
        for (const p of list) {
          const docs = await housingDocumentApi.list(p.id);
          documents[p.id] = docs;
        }

        if (cancelled) return;
        setData({
          propertyValue: config?.propertyValue ?? null,
          payments: list,
          documents,
        });
        setError(null);
      } catch (e) {
        if (cancelled) return;
        setError(
          e instanceof ApiError
            ? e.message
            : "No se pudo cargar la vivienda. ¿Está el servidor disponible?"
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const retry = () => {
    setError(null);
    setData(null);
    setReloadKey((k) => k + 1);
  };

  /** Convierte un File a base64 (sin el prefijo data:). */
  const fileToBase64 = async (file: File): Promise<string> => {
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const onSubmitPayment = async (data: HousingPaymentFormData, file?: File) => {
    let targetPaymentId: string | null = null;

    if (editing) {
      const updated = await housingApi.update(editing.id, data);
      targetPaymentId = updated.id;
      setData((prev) =>
        prev && {
          ...prev,
          payments: prev.payments
            .map((p) => (p.id === updated.id ? updated : p))
            .sort((a, b) => b.date.localeCompare(a.date)),
        }
      );
      notify("Pago actualizado correctamente");
    } else {
      const created = await housingApi.create(data);
      targetPaymentId = created.id;
      setData((prev) =>
        prev && {
          ...prev,
          payments: [created, ...prev.payments].sort((a, b) =>
            b.date.localeCompare(a.date)
          ),
        }
      );
      notify("Pago registrado correctamente");
    }

    // Subir foto si se seleccionó una
    if (file && targetPaymentId) {
      try {
        const base64 = await fileToBase64(file);
        await housingDocumentApi.create(targetPaymentId, {
          fileName: file.name,
          mimeType: file.type,
          data: base64,
        });
        // Refrescar documentos de este pago
        const docs = await housingDocumentApi.list(targetPaymentId);
        setData((prev) =>
          prev && {
            ...prev,
            documents: { ...prev.documents, [targetPaymentId]: docs },
          }
        );
        notify("Foto adjunta correctamente");
      } catch {
        notify("Pago guardado, pero no se pudo adjuntar la foto");
      }
    }

    setEditing(null);
  };

  const onDelete = async () => {
    if (!deleteTarget) return;
    await housingApi.remove(deleteTarget.id);
    const id = deleteTarget.id;
    setData((prev) => prev && { ...prev, payments: prev.payments.filter((p) => p.id !== id) });
    setDeleteTarget(null);
    notify("Pago eliminado");
  };

  /** Convierte base64 a un objeto URL de blob (más confiable para abrir en pestaña nueva). */
  const base64ToBlobUrl = (base64: string, mimeType: string): string | null => {
    if (!base64) return null;
    try {
      const byteCharacters = atob(base64);
      const byteArrays = [];
      for (let offset = 0; offset < byteCharacters.length; offset += 512) {
        const slice = byteCharacters.slice(offset, offset + 512);
        const byteNumbers = new Array(slice.length);
        for (let i = 0; i < slice.length; i++) {
          byteNumbers[i] = slice.charCodeAt(i);
        }
        byteArrays.push(new Uint8Array(byteNumbers));
      }
      const blob = new Blob(byteArrays, { type: mimeType });
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  };

  /** Abre la imagen del documento en una nueva pestaña. */
  const viewDocument = async (paymentId: string, docId: string) => {
    try {
      const doc = await housingDocumentApi.get(paymentId, docId);
      if (!doc.data) {
        notify("La foto no tiene datos disponibles");
        return;
      }
      const blobUrl = base64ToBlobUrl(doc.data, doc.mimeType);
      if (!blobUrl) {
        notify("No se pudo abrir la foto");
        return;
      }
      window.open(blobUrl, "_blank");
    } catch {
      notify("No se pudo abrir la foto");
    }
  };

  /** Descarga el documento adjunto. */
  const downloadDocument = async (paymentId: string, docId: string, fileName: string) => {
    try {
      const doc = await housingDocumentApi.get(paymentId, docId);
      if (!doc.data) {
        notify("La foto no tiene datos disponibles");
        return;
      }
      const blobUrl = base64ToBlobUrl(doc.data, doc.mimeType);
      if (!blobUrl) {
        notify("No se pudo descargar la foto");
        return;
      }
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      notify("No se pudo descargar la foto");
    }
  };

  /** Elimina un documento adjunto de un pago. */
  const deleteDocument = async (paymentId: string, docId: string, fileName: string) => {
    if (!confirm(`¿Eliminar el archivo "${fileName}"?`)) return;
    try {
      await housingDocumentApi.remove(paymentId, docId);
      const docs = await housingDocumentApi.list(paymentId);
      setData((prev) =>
        prev && {
          ...prev,
          documents: { ...prev.documents, [paymentId]: docs },
        }
      );
      notify("Documento eliminado");
    } catch {
      notify("No se pudo eliminar el documento");
    }
  };

  /** Abre el panel lateral de detalles de un pago y carga sus fotos en grande. */
  const openDetails = async (payment: HousingPaymentDto) => {
    setDetailsPayment(payment);
    setDetailsDocs([]);
    setDetailsOpen(true);
    try {
      const docs = await housingDocumentApi.list(payment.id);
      const detailed = await Promise.all(
        docs.map(async (d) => {
          const full = await housingDocumentApi.get(payment.id, d.id);
          // Solo incluir si tiene datos de imagen válidos
          if (!full.data) return null;
          const dataUrl = `data:${full.mimeType ?? d.mimeType};base64,${full.data}`;
          return {
            id: d.id,
            fileName: d.fileName,
            mimeType: full.mimeType ?? d.mimeType,
            dataUrl,
          };
        })
      );
      // Filtrar nulos (documentos sin datos)
      setDetailsDocs(detailed.filter((d): d is NonNullable<typeof d> => d !== null));
    } catch {
      notify("No se pudieron cargar los detalles del pago");
    }
  };

  const closeDetails = () => {
    setDetailsOpen(false);
    setDetailsPayment(null);
    setDetailsDocs([]);
  };

  if (data === null) {
    if (error) {
      return (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
          <span>{error}</span>
          <button
            onClick={retry}
            className="font-medium underline underline-offset-2 cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center py-16 text-sm text-zinc-500 dark:text-zinc-400">
        Cargando tu vivienda...
      </div>
    );
  }

  const { propertyValue, payments, documents } = data;
  const totalPagado = totalPagadoVivienda(payments);
  const restante = propertyValue !== null ? restanteVivienda(propertyValue, totalPagado) : 0;
  const pct = propertyValue !== null ? porcentajeVivienda(totalPagado, propertyValue) : 0;

  return (
    <div className="space-y-6">
      {/* Valor del inmueble + avance */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 space-y-4">
        <PropertyValueForm
          key={propertyValue ?? "sin-valor"}
          initialValue={propertyValue}
          onSaved={(v) => {
            setData((prev) => (prev ? { ...prev, propertyValue: v } : prev));
            notify("Valor del inmueble guardado");
          }}
        />

        {propertyValue !== null && propertyValue > 0 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg bg-emerald-50 px-4 py-3 dark:bg-emerald-900/30">
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Total pagado
                </p>
                <p className="text-xl font-bold text-emerald-800 dark:text-emerald-300">
                  {formatCurrency(totalPagado)}
                </p>
              </div>
              <div className={`rounded-lg px-4 py-3 ${restante < 0 ? "bg-red-50 dark:bg-red-900/30" : "bg-amber-50 dark:bg-amber-900/30"}`}>
                <p className={`text-xs font-medium ${restante < 0 ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}`}>
                  Saldo restante
                </p>
                <p className={`text-xl font-bold ${restante < 0 ? "text-red-800 dark:text-red-300" : "text-amber-800 dark:text-amber-300"}`}>
                  {formatCurrency(Math.abs(restante))}
                  {restante < 0 && <span className="text-xs ml-1">(pagado de más)</span>}
                </p>
              </div>
              <div className="rounded-lg bg-blue-50 px-4 py-3 dark:bg-blue-900/30">
                <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                  Avance
                </p>
                <p className="text-xl font-bold text-blue-800 dark:text-blue-300">
                  {pct.toFixed(1)}%
                </p>
              </div>
            </div>

            <div className="h-3 w-full rounded-full bg-zinc-100 dark:bg-zinc-700 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${Math.min(pct, 100)}%` }}
              />
            </div>
          </>
        )}
      </div>

      {/* Pagos */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Pagos registrados
          </h2>
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="w-full sm:w-auto min-h-[44px]"
          >
            <Plus className="h-4 w-4" />
            Registrar pago
          </Button>
        </div>

        {payments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl border-2 border-dashed border-zinc-200 dark:border-zinc-700">
            <HousePlus className="h-8 w-8 text-zinc-300 dark:text-zinc-600 mb-2" />
            <p className="text-zinc-500 dark:text-zinc-400 mb-2">
              Aún no hay pagos. Registra el primero (vale con fecha pasada si ya
              habías pagado antes).
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Registrar primer pago
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50">
                  <th className="py-3 px-4 text-left font-medium text-zinc-600 dark:text-zinc-400">
                    Fecha
                  </th>
                  <th className="py-3 px-4 text-right font-medium text-zinc-600 dark:text-zinc-400">
                    Valor
                  </th>
                  <th className="py-3 px-4 text-left font-medium text-zinc-600 dark:text-zinc-400">
                    Nota
                  </th>
                  <th className="py-3 px-4 text-center font-medium text-zinc-600 dark:text-zinc-400">
                    Foto
                  </th>
                  <th className="py-3 px-4 text-right font-medium text-zinc-600 dark:text-zinc-400">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const paymentDocs = documents?.[p.id] ?? [];
                  return (
                    <tr
                      key={p.id}
                      className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/30"
                    >
                      <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                        {formatDate(p.date)}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                        {formatCurrency(p.amount)}
                      </td>
                      <td className="py-3 px-4 text-zinc-500 dark:text-zinc-400">
                        {p.note || "—"}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {paymentDocs.length > 0 ? (
                          <div className="flex items-center justify-center gap-1">
                            {paymentDocs.map((d) => (
                              <div key={d.id} className="flex items-center gap-1">
                                <button
                                  onClick={() => viewDocument(p.id, d.id)}
                                  className="rounded-lg p-1 min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/30 transition-colors cursor-pointer"
                                  title={`Ver ${d.fileName}`}
                                >
                                  <Image className="h-3 w-3" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void downloadDocument(p.id, d.id, d.fileName);
                                  }}
                                  className="rounded-lg p-1 min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30 transition-colors cursor-pointer"
                                  title={`Descargar ${d.fileName}`}
                                >
                                  <Download className="h-3 w-3" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void deleteDocument(p.id, d.id, d.fileName);
                                  }}
                                  className="rounded-lg p-1 min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-red-500 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30 transition-colors cursor-pointer"
                                  title={`Eliminar ${d.fileName}`}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-zinc-400 text-xs">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => void openDetails(p)}
                            className="rounded-lg p-2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30 transition-colors cursor-pointer"
                            title="Detalles"
                          >
                            <FileText className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => {
                              setEditing(p);
                              setFormOpen(true);
                            }}
                            className="rounded-lg p-2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                            title="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(p)}
                            className="rounded-lg p-2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <HousingPaymentForm
        open={formOpen}
        onOpenChange={(o) => {
          setFormOpen(o);
          if (!o) setEditing(null);
        }}
        payment={editing}
        onSubmit={onSubmitPayment}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={() => setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar pago</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Eliminar el pago de {deleteTarget && formatCurrency(deleteTarget.amount)} del{" "}
              {deleteTarget && formatDate(deleteTarget.date)}? Esta acción no se
              puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void onDelete()}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Panel lateral: Detalles del pago de vivienda */}
      {detailsOpen && detailsPayment && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
            onClick={closeDetails}
          />
          <div className="fixed right-0 top-0 h-full w-full sm:w-[440px] bg-white dark:bg-zinc-900 shadow-2xl z-50 flex flex-col border-l border-zinc-200 dark:border-zinc-700">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-700">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Detalles del pago
              </h2>
              <button
                onClick={closeDetails}
                className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors"
                title="Cerrar"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                    Fecha
                  </span>
                  <span className="text-sm text-zinc-900 dark:text-zinc-100">
                    {formatDate(detailsPayment.date)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                    Valor
                  </span>
                  <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    {formatCurrency(detailsPayment.amount)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                    Nota
                  </span>
                  <span className="text-sm text-zinc-900 dark:text-zinc-100">
                    {detailsPayment.note || "—"}
                  </span>
                </div>
              </div>

              <div className="border-t pt-6 space-y-3">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Factura / Cuota adjunta
                </h3>
                {detailsDocs.length === 0 ? (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    Este pago no tiene fotos adjuntas.
                  </p>
                ) : (
                  <div className="grid gap-3">
                    {detailsDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/30 p-3"
                      >
                        <img
                          src={doc.dataUrl}
                          alt={`Factura ${doc.fileName}`}
                          className="w-full h-48 object-cover rounded-md mb-2 border border-zinc-200 dark:border-zinc-600"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300 truncate">
                            {doc.fileName}
                          </span>
                          <button
                            onClick={() => void downloadDocument(detailsPayment!.id, doc.id, doc.fileName)}
                            className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            Descargar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-700">
              <Button
                onClick={closeDetails}
                className="w-full"
              >
                Cerrar
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Formulario del valor del inmueble. Se monta con `key` desde el padre para
 * precargar el valor guardado sin setState en effects (regla react-hooks v6).
 */
function PropertyValueForm({
  initialValue,
  onSaved,
}: {
  initialValue: number | null;
  onSaved: (value: number) => void;
}) {
  const form = useForm<HousingConfigFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- incompatibilidad conocida de tipos RHF + Zod 4 (ver AGENTS.md)
    resolver: zodResolver(housingConfigSchema) as any,
    defaultValues: {
      propertyValue: (initialValue ?? undefined) as unknown as number,
    },
  });

  const onSubmit = async (data: HousingConfigFormData) => {
    const saved = await housingApi.saveConfig(data.propertyValue);
    onSaved(saved.propertyValue);
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex items-end gap-2">
      <div className="flex-1">
        <Controller
          control={form.control}
          name="propertyValue"
          render={({ field }) => (
            <CurrencyInput
              id="property-value"
              label="Valor del inmueble (COP)"
              placeholder="Ej: 239.203.565"
              value={field.value ?? null}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={form.formState.errors.propertyValue?.message}
            />
          )}
        />
      </div>
      <Button type="submit" disabled={form.formState.isSubmitting}>
        Guardar
      </Button>
    </form>
  );
}
