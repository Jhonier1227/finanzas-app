"use client";

import { Button } from "@/components/ui/button";
import { Shield, ArrowLeft, Trash2, CheckCircle } from "lucide-react";
import Link from "next/link";

export default function CuentaEliminada() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 py-12 px-4">
      <div className="mx-auto max-w-md space-y-8 text-center">
        {/* Volver */}
        <Link
          href="/politica-de-datos"
          className="inline-flex items-center gap-2 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="text-sm font-medium">Política de datos</span>
        </Link>

        {/* Icono y mensaje */}
        <div className="space-y-6">
          <div className="w-24 h-24 mx-auto rounded-full bg-emerald-100 flex items-center justify-center dark:bg-emerald-900/30">
            <CheckCircle className="h-12 w-12 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              Cuenta eliminada
            </h1>
            <p className="text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
              Tu cuenta y todos tus datos (sueldos, gastos, vivienda y fotos) han sido eliminados
              permanentemente de nuestros sistemas.
            </p>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-900/30">
              <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
                Esta acción es definitiva porque tú la solicitaste
              </p>
            </div>
          </div>

          {/* Link a política */}
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 space-y-3">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Puedes consultar qué datos se guardaban, para qué se usaban y cómo ejercer tus derechos en la
            </p>
            <Link
              href="/politica-de-datos"
              className="inline-flex items-center gap-1 text-emerald-600 hover:underline font-medium"
            >
              <Shield className="h-4 w-4" />
              Política de datos
            </Link>
          </div>

          {/* Volver al login */}
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 w-full"
          >
            <Button className="w-full min-h-[48px]">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Volver a iniciar sesión
            </Button>
          </Link>
        </div>

        {/* Footer */}
        <div className="text-center text-xs text-zinc-500 dark:text-zinc-400">
          <p>SoftwareJM — Finanzas App</p>
        </div>
      </div>
    </div>
  );
}