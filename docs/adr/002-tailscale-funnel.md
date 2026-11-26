# ADR 002: Tailscale Funnel vs Cloudflare Tunnel

## Status
**Accepted** — 2025-11-26

## Context
La aplicación necesita ser accesible desde internet (fuera de la red local) para acceso móvil. Dos opciones principales:

1. **Cloudflare Tunnel** - Túnel gratuito de Cloudflare, requiere cuenta, configuración DNS
2. **Tailscale Funnel** - Parte de Tailscale (ya en uso para acceso LAN), gratuito, URL fija `*.ts.net`

## Decision
**Elegir Tailscale Funnel**

## Rationale
| Factor | Tailscale Funnel | Cloudflare Tunnel |
|--------|------------------|-------------------|
| **Costo** | Gratis (incluido en Tailscale) | Gratis |
| **Configuración** | 1 comando (`tailscale funnel 3000`) | Config DNS + cloudflared |
| **URL** | Fija `*.ts.net` | Subdominio personalizado |
| **Infra existente** | Ya usa Tailscale para LAN | Requiere cuenta Cloudflare |
| **Seguridad** | Mismo túnel Tailscale (WireGuard) | TLS terminación en Cloudflare |
| **Mantenimiento** | Systemd service auto-restart | cloudflared service |

## Consequences
- **Positivo**: Setup en 1 comando, URL fija gratis, reusa infra Tailscale existente
- **Negativo**: URL menos personalizable (`.ts.net` vs dominio propio), depende de Tailscale
- **Mitigación**: Si se necesita dominio propio → Cloudflare Tunnel como capa extra (reverse proxy)

## Related
- ADR 001: Prisma Version Lock
- ADR 003: Chart Library Decision
- ADR 004: Offline-first con IndexedDB

## Review Date
**2026-05-26** (6 meses)