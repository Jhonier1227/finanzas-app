/**
 * Chart utilities using Recharts
 * Funciones helper para crear gráficos consistentes
 */

import { formatCurrency } from '@/lib/utils';
import type { ExpenseCategory } from '@/types';

// Paleta de colores para categorías
export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  'Alimentación': '#10b981',
  'Transporte': '#3b82f6',
  'Vivienda/Arriendo': '#8b5cf6',
  'Servicios públicos': '#f59e0b',
  'Entretenimiento': '#ec4899',
  'Salud': '#ef4444',
  'Educación': '#6366f1',
  'Ropa/Personal': '#14b8a6',
  'Ahorro/Inversión': '#84cc16',
  'Otros': '#64748b',
};

export interface PieSlice {
  name: string;
  value: number;
  color: string;
}

export interface BarDataPoint {
  name: string;
  realizado: number;
  planificado: number;
}

export interface LineDataPoint {
  name: string;
  Ingreso: number;
  Gastado: number;
}

// Configuración común para Recharts
export const CHART_COLORS = {
  primary: '#10b981',
  secondary: '#3b82f6',
  warning: '#f59e0b',
  error: '#ef4444',
  grid: '#e4e4e7',
  gridDark: '#3f3f46',
  axis: '#71717a',
  axisDark: '#a1a1aa',
  background: '#fff',
  backgroundDark: '#18181b',
  tooltipBg: '#fff',
  tooltipBgDark: '#18181b',
  tooltipShadow: '0 10px 25px -5px rgba(0,0,0,0.1)',
};

/**
 * Formateador compacto para ejes Y (1.5M, 250k, etc.)
 */
export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}k`;
  return value.toString();
}

/**
 * Obtener color de categoría
 */
export function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category as ExpenseCategory] || '#64748b';
}