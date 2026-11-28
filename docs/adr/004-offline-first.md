# ADR 004: Offline-first con IndexedDB + Sync Engine

## Status
**Accepted** — 2025-10-31

## Context
La aplicación debe funcionar sin conexión (PC viejo apagado, red inestable) y sincronizar automáticamente al recuperar conexión. Requisitos:

1. Registrar gastos offline
2. Sincronizar automáticamente al reconectar
3. Resolver conflictos (última escritura gana por `updatedAt`)
3. Persistencia local fiable (IndexedDB)

## Decision
**Arquitectura Offline-first con IndexedDB + Sync Queue + Sync Engine**

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Finance Store (Zustand)                │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │   Online    │  │  Offline    │  │    Sync Engine      │ │
│  │  (API)      │  │  (IndexedDB)│  │  (Sync Queue +      │ │
│  │             │  │             │  │   Conflict Resolution)│ │
│  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘ │
│        │                │                     │             │
│        └────────────────┴─────────────────────┘             │
│                              │                              │
│                    ┌─────────▼─────────┐                    │
│                    │   IndexedDB       │                    │
│                    │  (expenses,       │                    │
│                    │   salaries,       │                    │
│                    │   housing,        │                    │
│                    │   syncQueue)      │                    │
│                    └───────────────────┘                    │
└─────────────────────────────────────────────────────────────┘
```

## Components

### 1. Local DB (`src/lib/local-db.ts`)
- **idb** wrapper tipado
- Esquemas: `expenses`, `salaries`, `housingConfig`, `housingPayments`, `housingDocuments`, `syncQueue`
- Operaciones CRUD tipadas

### 2. Sync Queue (`syncQueue`)
- Operaciones pendientes: `{ type: 'create'|'update'|'delete', entity, data, timestamp }`
- Orden: create → update → delete (por timestamp)
- Persistente en IndexedDB

### 3. Sync Engine (`src/lib/sync-engine.ts`)
- **Detección conectividad**: `isServerReachable()` (HEAD `/api/auth/me`)
- **Procesamiento**: FIFO, reintentos con backoff exponencial
- **Conflictos**: Resolución por `updatedAt` (última escritura gana)
- **Limpieza**: Limpia cola tras éxito, maneja 401 (logout)

### 4. Finance Store (`src/store/finance-store.ts`)
- **Escritura optimista**: Guarda local → encola sync → notifica UI
- **Lectura**: Prioriza local (rápido), fusión con servidor al conectar
- **Indicadores UI**: Badges "Sin conexión", "Sincronizando...", "Sincronizado"

## Conflict Resolution
- **Estrategia**: Last-write-wins por `updatedAt`
- **Campos**: `updatedAt` en todas las entidades
- **Servidor**: Fuente de verdad final

## Offline Detection
- **No `navigator.onLine`** (poco fiable con Tailscale)
- **Active probing**: `HEAD /api/auth/me` cada 30s
- **Fallback**: IndexedDB como fuente de verdad

## Data Model (IndexedDB)
```typescript
// Expense local
interface LocalExpense {
  id: string;           // uuid (local_* si offline)
  userId: string;
  category: string;
  productName: string;
  description: string;
  price: number;
  type: 'realizado' | 'planificado';
  date: string;         // YYYY-MM-DD
  createdAt: number;    // timestamp
  updatedAt: number;    // timestamp (para conflictos)
  pendingSync?: boolean;
  localId?: string;     // id temporal si offline
}
```

## Sync Flow
```
1. Usuario crea gasto offline
   → Guarda en IndexedDB (pendingSync=true)
   → Encola en syncQueue {type: 'create', entity: 'expense', data}
   → UI muestra badge "Sin conexión"

2. Servidor disponible
   → Sync engine detecta conectividad
   → Procesa cola FIFO
   → POST /api/expenses → 201
   → Actualiza local (pendingSync=false, id=serverId)
   → Limpia cola

3. Conflicto (raro)
   → Comparar updatedAt local vs server
   → Ganador: mayor updatedAt
   → Merge automático, notificar si pérdida datos
```

## Consequences
- **Positivo**: UX fluida offline, cero pérdida datos, sync automático
- **Negativo**: Complejidad adicional (sync engine, conflict resolution)
- **Mitigación**: Tests exhaustivos (131 tests), sync engine aislado

## Related
- ADR 001: Prisma Version Lock
- ADR 002: Tailscale Funnel vs Cloudflare Tunnel
- ADR 003: Chart Library Decision

## Review Date
**2026-05-26** (6 meses)