"use client";

import { useEffect } from "react";

/**
 * Registro del Service Worker (Workbox) para PWA offline.
 * Se registra solo en producción y en cliente.
 */
export function SWRegistration() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    // Solo registrar en producción
    if (process.env.NODE_ENV !== "production") {
      console.log("[SW] Desarrollo: saltando registro");
      return;
    }

    const registerSW = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
        });

        console.log("[SW] Registrado correctamente:", registration.scope);

        // Manejar actualizaciones
        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              console.log("[SW] Nueva versión disponible, recargando...");
              // Opcional: notificar al usuario para recargar
              if (confirm("Nueva versión disponible. ¿Recargar?")) {
                window.location.reload();
              }
            }
          });
        });

        // Detectar cuando el SW toma el control
        let refreshing = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (refreshing) return;
          refreshing = true;
          window.location.reload();
        });

      } catch (error) {
        console.error("[SW] Error en registro:", error);
      }
    };

    registerSW();
  }, []);

  return null; // No renderiza nada
}