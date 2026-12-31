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

  try {
    const { count, size, warnings } = await generateSW({
      globDirectory: path.join(__dirname, "..", ".next", "server"),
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
      swDest: path.join(__dirname, "..", "public", "sw.js"),
      clientsClaim: true,
      skipWaiting: true,
      runtimeCaching: [
        // Assets estáticos: stale-while-revalidate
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
        // APIs: network-first
        {
          urlPattern: ({ url }) => url.pathname.startsWith("/api/"),
          handler: "NetworkFirst",
          options: {
            cacheName: "api-cache",
            networkTimeoutSeconds: 5,
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 5 * 60, // 5 min
            },
          },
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