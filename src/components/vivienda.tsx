"use client";

import { useEffect, useState, useRef } from "react";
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
import { formatCurrency, formatDate, formatCompactNumber } from "@/lib/utils";
import {
  totalPagadoVivienda,
  restanteVivienda,
  porcentajeVivienda,
} from "@/lib/calculations";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Button } from "@/components/ui/button";
import { HousingPaymentForm } from "@/components/housing-payment-form";
import { HousePlus, Download, Pencil, Plus, Trash2, FileText, Eye, ChevronLeft, ChevronRight, Filter } from "lucide-react";
import { ImageWithLoading } from "@/components/ui/image-with-loading";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function Vivienda() {
  const [data, setData] = useState<{
    propertyValue: number | null;
    payments: HousingPaymentDto[];
    documents: Record<string, HousingDocumentDto[]>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HousingPaymentDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HousingPaymentDto | null>(null);
  const [compactMode, setCompactMode] = useState(false);
  // Estados para edición del valor del inmueble
  const [editPropertyValueOpen, setEditPropertyValueOpen] = useState(false);
  const [confirmChangeOpen, setConfirmChangeOpen] = useState(false);
  const [newPropertyValue, setNewPropertyValue] = useState<string | null>(null);
  const [savingPropertyValue, setSavingPropertyValue] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Panel lateral de detalles
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsPayment, setDetailsPayment] = useState<HousingPaymentDto | null>(null);
  const [detailsDocs, setDetailsDocs] = useState<{ id: string; fileName: string; mimeType: string; dataUrl: string }[]>([]);
   const [detailsLoading, setDetailsLoading] = useState(false);
   const [detailsError, setDetailsError] = useState<string | null>(null);
   const detailsRequestIdRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [config, paymentsResult] = await Promise.all([
          housingApi.getConfig(),
          housingApi.list(),
        ]);

        const payments = paymentsResult;

        const documents: Record<string, HousingDocumentDto[]> = {};
        for (const p of payments) {
          const docs = await housingDocumentApi.list(p.id);
          documents[p.id] = docs;
        }

        if (cancelled) return;
        setData({
          propertyValue: config?.propertyValue ?? null,
          payments,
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
    return () => { cancelled = true; };
  }, [reloadKey]);

  const retry = () => { setError(null); setData(null); setReloadKey(k => k + 1); };

  const fileToBase64 = async (file: File): Promise<string> => {
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  };

  const onSubmitPayment = async (data: HousingPaymentFormData, file?: File) => {
    let targetPaymentId: string | null = null;
    if (editing) {
      const updated = await housingApi.update(editing.id, data);
      targetPaymentId = updated.id;
      setData(prev => prev && ({
        ...prev,
        payments: prev.payments.map(p => p.id === updated.id ? updated : p).sort((a, b) => b.date.localeCompare(a.date)),
      }));
      notify("Pago actualizado correctamente");
    } else {
      const created = await housingApi.create(data);
      targetPaymentId = created.id;
      setData(prev => prev && ({
        ...prev,
        payments: [created, ...prev.payments].sort((a, b) => b.date.localeCompare(a.date)),
      }));
      notify("Pago registrado correctamente");
    }
    if (file && targetPaymentId) {
      try {
        const base64 = await fileToBase64(file);
        await housingDocumentApi.create(targetPaymentId, {
          fileName: file.name,
          mimeType: file.type,
          data: base64,
        });
        const docs = await housingDocumentApi.list(targetPaymentId);
        setData(prev => prev && ({ ...prev, documents: { ...prev.documents, [targetPaymentId]: docs } }));
        notify("Foto adjunta correctamente");
      } catch { notify("Pago guardado, pero no se pudo adjuntar la foto"); }
    }
    setEditing(null);
  };

  const onDelete = async () => {
    if (!deleteTarget) return;
    await housingApi.remove(deleteTarget.id);
    const id = deleteTarget.id;
    setData(prev => prev && { ...prev, payments: prev.payments.filter(p => p.id !== id) });
    setDeleteTarget(null);
    notify("Pago eliminado");
  };

  const base64ToBlobUrl = (base64: string, mimeType: string): string | null => {
    if (!base64) return null;
    try {
      const byteCharacters = atob(base64);
      const byteArrays = [];
      for (let offset = 0; offset < byteCharacters.length; offset += 512) {
        const slice = byteCharacters.slice(offset, offset + 512);
        const byteNumbers = new Array(slice.length);
        for (let i = 0; i < slice.length; i++) byteNumbers[i] = slice.charCodeAt(i);
        byteArrays.push(new Uint8Array(byteNumbers));
      }
      const blob = new Blob(byteArrays, { type: mimeType });
      return URL.createObjectURL(blob);
    } catch { return null; }
  };

  const viewDocument = async (paymentId: string, docId: string) => {
    try {
      const doc = await housingDocumentApi.get(paymentId, docId);
      if (!doc.data) { notify("La foto no tiene datos disponibles"); return; }
      const blobUrl = base64ToBlobUrl(doc.data, doc.mimeType);
      if (!blobUrl) { notify("No se pudo abrir la foto"); return; }
      window.open(blobUrl, "_blank", "noopener,noreferrer");
    } catch { notify("No se pudo abrir la foto"); }
  };

  const downloadDocument = async (paymentId: string, docId: string, fileName: string) => {
    try {
      const doc = await housingDocumentApi.get(paymentId, docId);
      if (!doc.data) { notify("La foto no tiene datos disponibles"); return; }
      const blobUrl = base64ToBlobUrl(doc.data, doc.mimeType);
      if (!blobUrl) { notify("No se pudo descargar la foto"); return; }
      const link = document.createElement("a");
      link.href = blobUrl; link.download = fileName;
      document.body.appendChild(link); link.click(); document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch { notify("No se pudo descargar la foto"); }
  };

  const deleteDocument = async (paymentId: string, docId: string, fileName: string) => {
    if (!confirm(`¿Eliminar el archivo "${fileName}"?`)) return;
    try {
      await housingDocumentApi.remove(paymentId, docId);
      const docs = await housingDocumentApi.list(paymentId);
      setData(prev => prev && ({ ...prev, documents: { ...prev.documents, [paymentId]: docs } }));
      notify("Documento eliminado");
    } catch { notify("No se pudo eliminar el documento"); }
  };

// Helper: Promise con timeout
function withTimeout<T>(promise: Promise<T>, ms: number, timeoutError: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(timeoutError)), ms)
    ),
  ]);
}

  const openDetails = async (payment: HousingPaymentDto) => {
    // Incrementar requestId para invalidar respuestas anteriores (race condition)
    const currentRequestId = Date.now();
    detailsRequestIdRef.current = currentRequestId;
    
    setDetailsPayment(payment);
    setDetailsDocs([]);
    setDetailsLoading(true);
    setDetailsError(null);
    setDetailsOpen(true);
    
    try {
      const docs = await housingDocumentApi.list(payment.id);
      const detailed = await withTimeout(
        Promise.all(
          docs.map(async (d) => {
            const full = await housingDocumentApi.get(payment.id, d.id);
            if (!full.data) return null;
            const dataUrl = `data:${full.mimeType ?? d.mimeType};base64,${full.data}`;
            return { id: d.id, fileName: d.fileName, mimeType: full.mimeType ?? d.mimeType, dataUrl };
          })
        ),
        20000,
        "Tiempo de espera agotado cargando las imágenes."
      );
      // Solo actualizar si esta es la petición más reciente
      if (currentRequestId === detailsRequestIdRef.current) {
        setDetailsDocs(detailed.filter((d): d is NonNullable<typeof d> => d !== null));
        setDetailsLoading(false);
      }
    } catch (e) {
      if (currentRequestId === detailsRequestIdRef.current) {
        setDetailsError(e instanceof Error ? e.message : "No pudimos cargar la imagen.");
        setDetailsLoading(false);
      }
    }
  };

  const closeDetails = () => { setDetailsOpen(false); setDetailsPayment(null); setDetailsDocs([]); setDetailsError(null); };

  const openEditPropertyValue = () => {
    setNewPropertyValue(propertyValue?.toString() ?? null);
    setSaveError(null);
    setEditPropertyValueOpen(true);
  };

  const closeEditPropertyValue = () => {
    setEditPropertyValueOpen(false);
    setNewPropertyValue(null);
    setSaveError(null);
  };

  const handleContinueEdit = () => {
    if (newPropertyValue === null || newPropertyValue.trim() === "") {
      setSaveError("Escribe el valor del inmueble");
      return;
    }
    const num = Number(newPropertyValue.replace(/\./g, ""));
    if (isNaN(num) || num <= 0) {
      setSaveError("El valor del inmueble debe ser mayor a 0");
      return;
    }
    if (propertyValue !== null && num === propertyValue) {
      setSaveError("El valor es igual al actual");
      return;
    }
    setSaveError(null);
    setEditPropertyValueOpen(false);
    setConfirmChangeOpen(true);
  };

  const handleConfirmChange = async () => {
    if (newPropertyValue === null) return;
    setSavingPropertyValue(true);
    setSaveError(null);
    try {
      const num = Number(newPropertyValue.replace(/\./g, ""));
      const saved = await housingApi.saveConfig(num);
      setData(prev => prev ? { ...prev, propertyValue: saved.propertyValue } : prev);
      notify("Valor del inmueble guardado");
      setConfirmChangeOpen(false);
      setNewPropertyValue(null);
    } catch {
      setSaveError("No se pudo guardar el valor. Intenta de nuevo");
    } finally {
      setSavingPropertyValue(false);
    }
  };

  const handleCancelConfirm = () => {
    setConfirmChangeOpen(false);
    setEditPropertyValueOpen(true);
  };

  const closeConfirmChange = () => {
    setConfirmChangeOpen(false);
    setNewPropertyValue(null);
    setSaveError(null);
  };

  if (data === null) {
    if (error) return (
      <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
        <span>{error}</span>
        <button onClick={retry} className="font-medium underline underline-offset-2 cursor-pointer">Reintentar</button>
      </div>
    );
    return <div className="flex items-center justify-center py-16 text-sm text-zinc-500 dark:text-zinc-400">Cargando tu vivienda...</div>;
  }

  const { propertyValue, payments, documents } = data;
  const totalPagado = totalPagadoVivienda(payments);
  const restante = propertyValue !== null ? restanteVivienda(propertyValue, totalPagado) : 0;
  const pct = propertyValue !== null ? porcentajeVivienda(totalPagado, propertyValue) : 0;

  return (
    <div className="animate-fade-in space-y-6">
      {/* Header con stats y toggle compacto */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center">
            <HousePlus className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Mi Vivienda</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {payments.length} pago{payments.length !== 1 ? 's' : ''} • {formatCurrency(totalPagado)} pagado
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCompactMode(!compactMode)}
            className="touch-target-comfortable"
          >
            <Filter className="h-4 w-4 mr-1" />
            {compactMode ? 'Expandir' : 'Compacto'}
          </Button>
          <Button onClick={() => { setEditing(null); setFormOpen(true); }} className="w-full sm:w-auto min-h-[44px]">
            <Plus className="h-4 w-4 mr-1" /> Registrar pago
          </Button>
        </div>
      </div>

      {/* Valor del inmueble + avance */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 space-y-4">
        {propertyValue === null || propertyValue === 0 ? (
          // Pantalla A: Sin valor registrado - campo editable con botón Guardar
          <PropertyValueForm
            key="sin-valor"
            initialValue={null}
            onSaved={v => { setData(prev => prev ? { ...prev, propertyValue: v } : prev); notify("Valor del inmueble guardado"); }}
          />
        ) : (
          // Pantalla B: Con valor registrado - valor fijo + botón Modificar
          <>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Valor del inmueble</p>
                <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">{formatCurrency(propertyValue)}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={openEditPropertyValue}
                className="w-full sm:w-auto min-h-[44px]"
              >
                <Pencil className="h-4 w-4 mr-1" /> Modificar
              </Button>
            </div>
          </>
        )}

        {propertyValue !== null && propertyValue > 0 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg bg-emerald-50 px-4 py-3 dark:bg-emerald-900/30">
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Total pagado</p>
                <p className="text-xl font-bold text-emerald-800 dark:text-emerald-300">{formatCurrency(totalPagado)}</p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">{formatCompactNumber(totalPagado)}</p>
              </div>
              <div className={`rounded-lg px-4 py-3 ${restante < 0 ? "bg-red-50 dark:bg-red-900/30" : "bg-amber-50 dark:bg-amber-900/30"}`}>
                <p className={`text-xs font-medium ${restante < 0 ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}`}>Saldo restante</p>
                <p className={`text-xl font-bold ${restante < 0 ? "text-red-800 dark:text-red-300" : "text-amber-800 dark:text-amber-300"}`}>{formatCurrency(Math.abs(restante))}</p>
                {restante < 0 && <p className="text-xs text-red-600 dark:text-red-400 mt-1">(pagado de más)</p>}
              </div>
              <div className="rounded-lg bg-blue-50 px-4 py-3 dark:bg-blue-900/30">
                <p className="text-xs font-medium text-blue-700 dark:text-blue-400">Avance</p>
                <p className="text-xl font-bold text-blue-800 dark:text-blue-300">{pct.toFixed(1)}%</p>
                <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">{formatCompactNumber(totalPagado)} de {formatCompactNumber(propertyValue)}</p>
              </div>
            </div>

            <div className="h-3 w-full rounded-full bg-zinc-100 dark:bg-zinc-700 overflow-hidden">
              <div className="h-full rounded-full bg-emerald-500 transition-all duration-700" style={{ width: `${Math.min(pct, 100)}%` }} />
            </div>

            <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>0%</span>
              <span>25%</span>
              <span>50%</span>
              <span>75%</span>
              <span>100%</span>
            </div>
          </>
        )}
      </div>

      {/* Pagos */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Pagos registrados</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCompactMode(!compactMode)} className="touch-target-comfortable">
              <Filter className="h-4 w-4 mr-1" /> {compactMode ? 'Expandir' : 'Compacto'}
            </Button>
            <Button onClick={() => { setEditing(null); setFormOpen(true); }} className="w-full sm:w-auto min-h-[44px]">
              <Plus className="h-4 w-4 mr-1" /> Registrar pago
            </Button>
          </div>
        </div>

        {payments.length === 0 ? (
          <div className="animate-slide-up flex flex-col items-center justify-center py-16 text-center rounded-2xl border-2 border-dashed border-zinc-200 dark:border-zinc-700">
            <HousePlus className="h-8 w-8 text-zinc-300 dark:text-zinc-600 mb-2" />
            <p className="text-zinc-500 dark:text-zinc-400 mb-2">Aún no hay pagos. Registra el primero (vale con fecha pasada si ya habías pagado antes).</p>
            <Button variant="outline" size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Registrar primer pago
            </Button>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className={`w-full text-sm table-zebra ${compactMode ? 'compact-table' : ''}`}>
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50">
                    <th className={`py-3 px-4 text-left font-semibold text-zinc-600 dark:text-zinc-400 tracking-wide uppercase text-xs ${compactMode ? 'py-2 px-3' : 'py-3 px-4'}`}>Fecha</th>
                    <th className={`py-3 px-4 text-right font-semibold text-zinc-600 dark:text-zinc-400 tracking-wide uppercase text-xs ${compactMode ? 'py-2 px-3' : 'py-3 px-4'}`}>Valor</th>
                    <th className={`py-3 px-4 text-left font-semibold text-zinc-600 dark:text-zinc-400 tracking-wide uppercase text-xs hidden sm:table-cell ${compactMode ? 'py-2 px-3' : 'py-3 px-4'}`}>Nota</th>
                    <th className={`py-3 px-4 text-center font-semibold text-zinc-600 dark:text-zinc-400 tracking-wide uppercase text-xs ${compactMode ? 'py-2 px-3' : 'py-3 px-4'}`}>Foto</th>
                    <th className={`py-3 px-4 text-right font-semibold text-zinc-600 dark:text-zinc-400 tracking-wide uppercase text-xs ${compactMode ? 'py-2 px-3' : 'py-3 px-4'}`}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const paymentDocs = documents?.[p.id] ?? [];
                    return (
                      <tr key={p.id} className="border-b border-zinc-100 last:border-0 hover:bg-emerald-50/50 dark:border-zinc-700 dark:hover:bg-emerald-900/10 transition-colors duration-150">
                        <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300 whitespace-nowrap">{formatDate(p.date)}</td>
                        <td className="py-3 px-4 text-right font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">{formatCurrency(p.amount)}</td>
                        <td className="py-3 px-4 hidden sm:table-cell text-zinc-500 dark:text-zinc-400 truncate max-w-[200px]">{p.note || "—"}</td>
                        <td className="py-3 px-4 text-center">
                          {paymentDocs.length > 0 ? (
                            <div className="flex items-center justify-center gap-1">
                              {paymentDocs.map((d) => (
                                <div key={d.id} className="flex items-center gap-1">
                                  <button onClick={() => viewDocument(p.id, d.id)} className="rounded-lg p-1.5 min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/30 transition-colors cursor-pointer touch-target" title={`Ver ${d.fileName}`}>
                                    <Eye className="h-4 w-4" />
                                  </button>
                                  <button onClick={(e) => { e.stopPropagation(); void downloadDocument(p.id, d.id, d.fileName); }} className="rounded-lg p-1.5 min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30 transition-colors cursor-pointer touch-target" title={`Descargar ${d.fileName}`}>
                                    <Download className="h-4 w-4" />
                                  </button>
                                  <button onClick={(e) => { e.stopPropagation(); void deleteDocument(p.id, d.id, d.fileName); }} className="rounded-lg p-1.5 min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-red-500 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30 transition-colors cursor-pointer touch-target" title={`Eliminar ${d.fileName}`}>
                                    <Trash2 className="h-4 w-4" />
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
                            <button onClick={() => void openDetails(p)} className="rounded-lg p-2.5 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30 transition-all duration-150 active:scale-95 focus-ring-enhanced touch-target-comfortable" title="Detalles">
                              <FileText className="h-5 w-5" />
                            </button>
                            <button onClick={() => { setEditing(p); setFormOpen(true); }} className="rounded-lg p-2.5 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-700 transition-all duration-150 active:scale-95 focus-ring-enhanced touch-target-comfortable" title="Editar">
                              <Pencil className="h-5 w-5" />
                            </button>
                            <button onClick={() => setDeleteTarget(p)} className="rounded-lg p-2.5 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-all duration-150 active:scale-95 focus-ring-enhanced touch-target-comfortable" title="Eliminar">
                              <Trash2 className="h-5 w-5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-700 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>{payments.length} pagos • {formatCurrency(totalPagado)} total</span>
            </div>
          </div>
        )}
      </div>

      <HousingPaymentForm
        open={formOpen}
        onOpenChange={(o) => { setFormOpen(o); if (!o) setEditing(null); }}
        payment={editing}
        onSubmit={onSubmitPayment}
      />

      {/* Pantalla C: Ventana "Modificar valor del inmueble" (Dialog) */}
      <Dialog open={editPropertyValueOpen} onOpenChange={closeEditPropertyValue}>
        <DialogContent className="max-w-md p-6 space-y-4 animate-fade-in">
          <DialogHeader>
            <DialogTitle>Modificar valor del inmueble</DialogTitle>
            <DialogDescription>
              Ingresa el nuevo valor del inmueble. El valor actual es {formatCurrency(propertyValue ?? 0)}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Valor actual: <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(propertyValue ?? 0)}</span>
            </p>
            <CurrencyInput
              id="nuevo-valor-inmueble"
              label="Nuevo valor (COP)"
              placeholder="Ej: 239.203.565"
              value={newPropertyValue ? Number(newPropertyValue.replace(/\./g, "")) : null}
              onChange={(v) => setNewPropertyValue(v !== null ? v.toString() : null)}
              error={saveError ?? undefined}
            />
            {saveError && <p className="text-sm text-red-600 dark:text-red-400">{saveError}</p>}
          </div>
          <DialogFooter className="justify-end space-x-3">
            <Button variant="ghost" onClick={closeEditPropertyValue} disabled={savingPropertyValue}>
              Cancelar
            </Button>
            <Button onClick={handleContinueEdit} disabled={savingPropertyValue} className="min-h-[44px]">
              Continuar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pantalla D: Confirmación (AlertDialog) */}
      <AlertDialog open={confirmChangeOpen} onOpenChange={closeConfirmChange}>
        <AlertDialogContent className="animate-scale-in">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Confirmas el cambio?</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de cambiar el valor del inmueble de{" "}
              <strong>{formatCurrency(propertyValue ?? 0)}</strong> a{" "}
              <strong>{formatCurrency(Number((newPropertyValue ?? "0").replace(/\./g, "")))}</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="justify-end space-x-3">
            <AlertDialogCancel onClick={handleCancelConfirm} disabled={savingPropertyValue}>
              No, volver
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmChange} disabled={savingPropertyValue}>
              {savingPropertyValue ? "Guardando..." : "Sí, cambiar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent className="animate-scale-in">
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar pago</AlertDialogTitle>
            <AlertDialogDescription>¿Eliminar el pago de {deleteTarget && formatCurrency(deleteTarget.amount)} del {deleteTarget && formatDate(deleteTarget.date)}? Esta acción no se puede deshacer.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void onDelete()}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Panel lateral: Detalles */}
      {detailsOpen && detailsPayment && (
        <>
          <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm" onClick={closeDetails} />
          <div className="fixed right-0 top-0 h-full w-full sm:w-[440px] bg-white dark:bg-zinc-900 shadow-2xl z-50 flex flex-col border-l border-zinc-200 dark:border-zinc-700 animate-slide-in">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-700">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Detalles del pago</h2>
              <button onClick={closeDetails} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors touch-target" title="Cerrar">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="space-y-3 border-b border-zinc-200 dark:border-zinc-700 pb-6">
                <div className="flex items-center gap-3"><span className="text-sm font-medium text-zinc-500 dark:text-zinc-400 w-24">Fecha</span><span className="text-sm text-zinc-900 dark:text-zinc-100">{formatDate(detailsPayment.date)}</span></div>
                <div className="flex items-center gap-3"><span className="text-sm font-medium text-zinc-500 dark:text-zinc-400 w-24">Valor</span><span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{formatCurrency(detailsPayment.amount)}</span></div>
                <div className="flex items-center gap-3"><span className="text-sm font-medium text-zinc-500 dark:text-zinc-400 w-24">Nota</span><span className="text-sm text-zinc-900 dark:text-zinc-100">{detailsPayment.note || "—"}</span></div>
              </div>
              <div className="border-t pt-6 space-y-3">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Factura / Cuota adjunta</h3>
                {detailsLoading ? (
                  <div className="flex flex-col items-center justify-center py-8 space-y-3">
                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-emerald-500 border-t-transparent" />
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">Cargando imagen, por favor espera...</p>
                  </div>
                ) : detailsError ? (
                  <div className="flex flex-col items-center justify-center py-8 space-y-3 text-center">
                    <p className="text-sm text-red-600 dark:text-red-400">{detailsError}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void openDetails(detailsPayment!)}
                      className="min-h-[44px]"
                    >
                      Reintentar
                    </Button>
                  </div>
                ) : detailsDocs.length === 0 ? (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">Este pago no tiene fotos adjuntas.</p>
                ) : (
                  <div className="grid gap-3">
                    {detailsDocs.map((doc) => (
                      <div key={doc.id} className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/30 p-3">
                        <ImageWithLoading
                          src={doc.dataUrl}
                          alt={`Factura ${doc.fileName}`}
                          className="w-full h-48 object-cover rounded-md mb-2 border border-zinc-200 dark:border-zinc-600"
                          onError={() => notify("No se pudo cargar la imagen")}
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300 truncate">{doc.fileName}</span>
                          <button onClick={() => void downloadDocument(detailsPayment!.id, doc.id, doc.fileName)} className="text-xs text-blue-600 dark:text-blue-400 hover:underline">Descargar</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-700">
              <Button onClick={closeDetails} className="w-full">Cerrar</Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function PropertyValueForm({ initialValue, onSaved }: { initialValue: number | null; onSaved: (value: number) => void }) {
  const form = useForm<HousingConfigFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- zodResolver + RHF + Zod 4 incompatibilidad de tipos conocida
    resolver: zodResolver(housingConfigSchema) as any,
    defaultValues: { propertyValue: (initialValue ?? undefined) as unknown as number },
  });
  const onSubmit = async (data: HousingConfigFormData) => { const saved = await housingApi.saveConfig(data.propertyValue); onSaved(saved.propertyValue); };
  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex items-end gap-2">
      <div className="flex-1">
        <Controller control={form.control} name="propertyValue" render={({ field }) => (
          <CurrencyInput id="property-value" label="Valor del inmueble (COP)" placeholder="Ej: 239.203.565" value={field.value ?? null} onChange={field.onChange} onBlur={field.onBlur} error={form.formState.errors.propertyValue?.message} />
        )} />
      </div>
      <Button type="submit" disabled={form.formState.isSubmitting} className="min-h-[44px]">Guardar</Button>
    </form>
  );
}