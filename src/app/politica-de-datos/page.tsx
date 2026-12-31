"use client";

import { Button } from "@/components/ui/button";
import { Shield, Mail, Database, ShieldCheck, FileText, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function PoliticaDeDatos() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 py-12 px-4">
      <div className="mx-auto max-w-3xl space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="text-sm font-medium">Volver al inicio</span>
          </Link>
          <div className="flex items-center justify-center gap-3">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 flex items-center justify-center dark:bg-emerald-900/30">
              <Shield className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="text-left">
              <h1 className="text-3xl font-bold text-zinc-900 dark:text-zinc-100">Política de Datos</h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                Versión 1.0 — Borrador
              </p>
            </div>
          </div>
        </div>

        {/* Responsable */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            <Shield className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Responsable del tratamiento
          </h2>
          <dl className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
            <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="font-medium text-zinc-900 dark:text-zinc-100">Responsable:</dt>
              <dd>SoftwareJM</dd>
              <dt className="font-medium text-zinc-900 dark:text-zinc-100">Contacto:</dt>
              <dd>
                <a href="mailto:jhonisoftware@gmail.com" className="text-emerald-600 hover:underline">
                  jhonisoftware@gmail.com
                </a>
              </dd>
            </div>
          </dl>
        </section>

        {/* Datos que se recogen */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            <Database className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Datos que se guardan
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            La aplicación guarda únicamente los datos que tú introduces para gestionar tus finanzas personales:
          </p>
          <ul className="list-disc list-inside space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
            <li><strong>Cuenta:</strong> correo electrónico, contraseña (hash), nombre y apellido opcionales, fecha de aceptación de esta política y versión.</li>
            <li><strong>Sueldos:</strong> importe mensual por año y mes.</li>
            <li><strong>Gastos:</strong> nombre, categoría, descripción opcional, importe, tipo (realizado/planificado) y fecha.</li>
            <li><strong>Vivienda:</strong> valor del inmueble, pagos (fecha, importe, nota opcional) y fotos adjuntas opcionales (facturas/cuotas en base64).</li>
          </ul>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2">
            No se recogen datos de geolocalización, contactos, microphone, cámara ni ningún otro dato sensible.
          </p>
        </section>

        {/* Finalidad */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Finalidad del tratamiento
          </h2>
          <ul className="list-disc list-inside space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
            <li>Permitirte registrar y consultar tus sueldos, gastos y vivienda.</li>
            <li>Calcular y mostrar resúmenes, gráficos y comparativas mensuales/anuales.</li>
            <li>Sincronizar tus datos entre dispositivos (cuando el servidor esté disponible) mediante cola offline.</li>
            <li>Enviar notificaciones locales (solo en tu dispositivo) sobre guardados y sincronización.</li>
          </ul>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2">
            No se usan tus datos para publicidad, perfilado comercial, venta a terceros ni toma de decisiones automatizadas.
          </p>
        </section>

        {/* Derechos */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            <FileText className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Tus derechos
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Tienes derecho a:
          </p>
          <ul className="list-disc list-inside space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
            <li><strong>Acceder</strong> a tus datos y obtener una copia.</li>
            <li><strong>Rectificar</strong> datos inexactos o incompletos (desde tu perfil en la app).</li>
            <li><strong>Suprimir</strong> tu cuenta y todos tus datos (botón «Eliminar cuenta» en tu perfil).</li>
            <li><strong>Oponerte</strong> al tratamiento y a la portabilidad de tus datos.</li>
          </ul>
        </section>

        {/* Cómo ejercerlos */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            <Mail className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Cómo ejercer tus derechos
          </h2>
          <ul className="list-disc list-inside space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
            <li>Desde la propia app: edita tu perfil, elimina gastos/pagos/fotos, o usa «Eliminar cuenta».</li>
            <li>Por correo: escribe a <a href="mailto:jhonisoftware@gmail.com" className="text-emerald-600 hover:underline">jhonisoftware@gmail.com</a> indicando el derecho que quieres ejercer y tu correo de cuenta.</li>
          </ul>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2">
            Responderemos en un plazo máximo de 30 días.
          </p>
        </section>

        {/* Copias de seguridad */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            <Database className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Copias de seguridad
          </h2>
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            La base de datos (SQLite) se respalda automáticamente en el servidor cada semana.
            Los respaldos se conservan según la política de retención del servidor (ver <code className="font-mono text-sm">deploy/DEPLOY.md</code>).
          </p>
          <p className="text-sm text-amber-700 dark:text-amber-300 mt-2">
            <strong>Aviso:</strong> Si se restaura una copia de seguridad anterior, las cuentas eliminadas después de esa copia
            volverán a existir. Deberás volver a eliminar tu cuenta si deseas que desaparezca definitivamente.
          </p>
        </section>

        {/* Borrador notice */}
        <div className="rounded-xl border-2 border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-900/30">
          <p className="text-sm text-amber-800 dark:text-amber-200">
            <strong>Estado: Borrador.</strong> Esta política está en revisión y puede cambiar. La versión definitiva
            se publicará antes de cualquier publicación pública de la aplicación.
          </p>
        </div>

        {/* Footer */}
        <div className="text-center text-xs text-zinc-500 dark:text-zinc-400">
          <p>Última actualización: 31 de diciembre de 2026</p>
          <p className="mt-1">SoftwareJM — Finanzas App</p>
        </div>
      </div>
    </div>
  );
}