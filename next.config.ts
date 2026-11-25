import type { NextConfig } from "next";
import { GenerateSW } from "workbox-webpack-plugin";

const nextConfig: NextConfig = {
  // T6.2: build standalone (mínimo node_modules para producción) — se compila
  // en el PC personal y se copia al servidor; el PC viejo NUNCA compila (RNF-10).
  output: "standalone",

  // Security headers (RNF-04, RNF-05, OWASP)
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Prevent MIME type sniffing
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Prevent clickjacking
          { key: "X-Frame-Options", value: "DENY" },
          // Referrer policy
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Permissions policy (no camera, mic, geolocation)
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          // Content Security Policy
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // Scripts: self + unsafe-inline (necesario para Next.js inline scripts) + unsafe-eval (dev/hot-reload)
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              // Styles: self + unsafe-inline (Tailwind, Radix inline styles)
              "style-src 'self' 'unsafe-inline'",
              // Images: self + data: (base64 icons, housing documents) + blob: (file previews)
              "img-src 'self' data: blob:",
              // Fonts: self + data: (base64 fonts if any)
              "font-src 'self' data:",
              // Connect: self + Tailscale IP + trycloudflare (si se usa)
              "connect-src 'self' http://100.76.131.36:3000 https://*.trycloudflare.com",
              // Frames: none
              "frame-ancestors 'none'",
              // Base URI: self
              "base-uri 'self'",
              // Form actions: self
              "form-action 'self'",
              // Upgrade insecure requests (cuando HTTPS via Tailscale Funnel)
              "upgrade-insecure-requests",
            ].join("; "),
          },
        ],
      },
      // PWA assets sin CSP restrictivo (servidos estáticos)
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript" },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/workbox-:hash(.*)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          { key: "Content-Type", value: "application/manifest+json" },
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
      {
        source: "/icons/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },

  // Service Worker con Workbox (PWA - Lote 4)
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.plugins.push(
        new GenerateSW({
          swDest: "public/sw.js",
          clientsClaim: true,
          skipWaiting: true,
          // No precachear HTML (solo assets estáticos)
          exclude: [/\.html$/, /\.json$/, /\.map$/],
          // Runtime caching strategies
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
            // APIs: network-first (siempre intentar red, fallback a cache)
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
            // Imágenes: cache-first (base64 housing docs pueden ser grandes)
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
        })
      );
    }
    return config;
  },
};

export default nextConfig;
