import { generateSW } from "workbox-build";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function generateServiceWorker() {
  console.log("Generando Service Worker con Workbox...");

  // Asegurar que el directorio public existe
  const publicDir = path.join(__dirname, "..", "public");
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  // Solo precachear archivos estáticos públicos (NO .next/server)
  // next build genera los assets estáticos en .next/static/
  const staticDir = path.join(__dirname, "..", ".next", "static");
  const publicDir2 = path.join(__dirname, "..", "public");

  // Verificar que existen los directorios
  if (!fs.existsSync(staticDir)) {
    console.warn("⚠️ Directorio .next/static no encontrado, ejecutar 'npm run build' primero");
  }
  if (!fs.existsSync(publicDir2)) {
    fs.mkdirSync(publicDir2, { recursive: true });
  }

  try {
    const { count, size, warnings } = await generateSW({
      globDirectory: staticDir,
      globPatterns: [
        "**/*.js",
        "**/*.css",
        "**/*.woff",
        "**/*.woff2",
        "**/*.ttf",
        "**/*.eot",
        "**/*.png",
        "**/*.jpg",
        "**/*.jpeg",
        "**/*.svg",
        "**/*.webp",
        "**/*.ico",
        "**/*.map",
        "manifest.webmanifest",
      ],
      // También incluir archivos de public/
      additionalManifestEntries: fs.existsSync(publicDir2)
        ? fs.readdirSync(publicDir2).map((file) => ({
            url: `/${file}`,
            revision: null,
          }))
        : [],
      swDest: path.join(__dirname, "..", "public", "sw.js"),
      clientsClaim: true,
      skipWaiting: true,
      runtimeCaching: [
        // Assets estáticos de _next/static: stale-while-revalidate
        {
          urlPattern: ({ url }) =>
            url.pathname.startsWith("/_next/static/") ||
            url.pathname.startsWith("/icons/") ||
            url.pathname === "/manifest.webmanifest",
          handler: "StaleWhileRevalidate",
          options: {
            cacheName: "static-assets",
            expiration: {
              maxEntries: 200,
              maxAgeSeconds: 30 * 24 * 60 * 60, // 30 días
            },
          },
        },
        // APIs: NetworkOnly (nunca cachear respuestas de API)
        {
          urlPattern: ({ url }) => url.pathname.startsWith("/api/"),
          handler: "NetworkOnly",
        },
        // Imágenes: cache-first
        {
          urlPattern: ({ url }) =>
            url.pathname.match(/\.(png|jpg|jpeg|svg|webp|ico)$/),
          handler: "CacheFirst",
          options: {
            cacheName: "images",
            expiration: {
              maxEntries: 50,
              maxAgeSeconds: 30 * 24 * 60 * 60,
            },
          },
        },
        // Fuentes: cache-first
        {
          urlPattern: ({ url }) =>
            url.pathname.match(/\.(woff|woff2|ttf|eot)$/),
          handler: "CacheFirst",
          options: {
            cacheName: "fonts",
            expiration: {
              maxEntries: 20,
              maxAgeSeconds: 365 * 24 * 60 * 60,
            },
          },
        },
      ],
    });

    console.log(`✅ Service Worker generado: ${count} archivos, ${(size / 1024).toFixed(1)} KB`);
    if (warnings.length > 0) {
      console.warn("⚠️ Advertencias:", warnings);
    }
  } catch (error) {
    console.error("❌ Error generando SW:", error);
    process.exit(1);
  }
}

generateServiceWorker();