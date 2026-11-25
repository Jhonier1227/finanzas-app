/**
 * Design Tokens - Finanzas App
 * Fuente única de verdad para colores, espaciado, tipografía, sombras, radios, breakpoints
 * Usados en globals.css (CSS custom properties) y accesibles vía JS/TS
 */

// ============================================
// COLORES - Paleta semántica (light / dark)
// ============================================

export const colors = {
  // Colores de marca (brand)
  brand: {
    50: '#ecfdf5',
    100: '#d1fae5',
    200: '#a7f3d0',
    300: '#6ee7b7',
    400: '#34d399',
    500: '#10b981',  // primary
    600: '#059669',
    700: '#047857',
    800: '#065f46',
    900: '#064e3b',
    950: '#022c22',
  },

  // Azul (secondary / info)
  blue: {
    50: '#eff6ff',
    100: '#dbeafe',
    200: '#bfdbfe',
    300: '#93c5fd',
    400: '#60a5fa',
    500: '#3b82f6',  // secondary
    600: '#2563eb',
    700: '#1d4ed8',
    800: '#1e40af',
    900: '#1e3a8a',
    950: '#172554',
  },

  // Ámbar (warning / planificado)
  amber: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#fbbf24',
    500: '#f59e0b',  // warning
    600: '#d97706',
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
    950: '#451a03',
  },

  // Rojo (error / realizado negativo)
  red: {
    50: '#fef2f2',
    100: '#fee2e2',
    200: '#fecaca',
    300: '#fca5a5',
    400: '#f87171',
    500: '#ef4444',  // error
    600: '#dc2626',
    700: '#b91c1c',
    800: '#991b1b',
    900: '#7f1d1d',
    950: '#450a0a',
  },

  // Violeta (accent / vivienda)
  violet: {
    50: '#f5f3ff',
    100: '#ede9fe',
    200: '#ddd6fe',
    300: '#c4b5fd',
    400: '#a78bfa',
    500: '#8b5cf6',
    600: '#7c3aed',
    700: '#6d28d9',
    800: '#5b21b6',
    900: '#4c1d95',
    950: '#2e1065',
  },

  // Neutros (zinc - base para UI)
  zinc: {
    50: '#fafafa',
    100: '#f4f4f5',
    200: '#e4e4e7',
    300: '#d4d4d8',
    400: '#a1a1aa',
    500: '#71717a',
    600: '#52525b',
    700: '#3f3f46',
    800: '#27272a',
    900: '#18181b',
    950: '#09090b',
  },

  // Semánticos (alias para uso directo en componentes)
  semantic: {
    // Fondos
    bg: {
      primary: '#ffffff',
      secondary: '#fafafa',
      tertiary: '#f4f4f5',
      inverse: '#18181b',
      hover: '#f4f4f5',
      active: '#e4e4e7',
    },
    // Texto
    text: {
      primary: '#18181b',
      secondary: '#3f3f46',
      tertiary: '#71717a',
      inverse: '#fafafa',
      muted: '#a1a1aa',
      link: '#059669',
      linkHover: '#047857',
    },
    // Bordes
    border: {
      light: '#e4e4e7',
      medium: '#d4d4d8',
      dark: '#a1a1aa',
      focus: '#10b981',
      error: '#ef4444',
    },
    // Estados
    state: {
      success: '#10b981',
      successBg: '#ecfdf5',
      successText: '#065f46',
      warning: '#f59e0b',
      warningBg: '#fffbeb',
      warningText: '#92400e',
      error: '#ef4444',
      errorBg: '#fef2f2',
      errorText: '#991b1b',
      info: '#3b82f6',
      infoBg: '#eff6ff',
      infoText: '#1e40af',
    },
    // Categorías de gasto (accesibles WCAG AA)
    category: {
      'Alimentación': '#059669',
      'Transporte': '#2563eb',
      'Vivienda/Arriendo': '#7c3aed',
      'Servicios públicos': '#d97706',
      'Entretenimiento': '#db2777',
      'Salud': '#dc2626',
      'Educación': '#4f46e5',
      'Ropa/Personal': '#0d9488',
      'Ahorro/Inversión': '#65a30d',
      'Otros': '#52525b',
    },
  },
} as const;

// ============================================
// ESPACIADO (spacing scale - 4px base)
// ============================================

export const spacing = {
  0: '0',
  1: '0.25rem',   // 4px
  2: '0.5rem',    // 8px
  3: '0.75rem',   // 12px
  4: '1rem',      // 16px
  5: '1.25rem',   // 20px
  6: '1.5rem',    // 24px
  8: '2rem',      // 32px
  10: '2.5rem',   // 40px
  12: '3rem',     // 48px
  16: '4rem',     // 64px
  20: '5rem',     // 80px
  24: '6rem',     // 96px,
} as const;

// ============================================
// TIPOGRAFÍA
// ============================================

export const typography = {
  fontFamily: {
    sans: ['Geist', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
    mono: ['Geist Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
  },
  fontSize: {
    xs: ['0.75rem', { lineHeight: '1rem' }],      // 12px
    sm: ['0.875rem', { lineHeight: '1.25rem' }],  // 14px
    base: ['1rem', { lineHeight: '1.5rem' }],     // 16px
    lg: ['1.125rem', { lineHeight: '1.75rem' }],  // 18px
    xl: ['1.25rem', { lineHeight: '1.75rem' }],   // 20px
    '2xl': ['1.5rem', { lineHeight: '2rem' }],    // 24px
    '3xl': ['1.875rem', { lineHeight: '2.25rem' }], // 30px
    '4xl': ['2.25rem', { lineHeight: '2.5rem' }], // 36px
  },
  fontWeight: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
  letterSpacing: {
    tight: '-0.02em',
    normal: '0',
    wide: '0.02em',
  },
} as const;

// ============================================
// RADIOS (border radius)
// ============================================

export const borderRadius = {
  none: '0',
  sm: '0.25rem',    // 4px
  md: '0.375rem',   // 6px
  lg: '0.5rem',     // 8px
  xl: '0.75rem',    // 12px
  '2xl': '1rem',    // 16px
  '3xl': '1.5rem',  // 24px
  full: '9999px',
} as const;

// ============================================
// SOMBRAS (box-shadow)
// ============================================

export const shadows = {
  none: 'none',
  xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  sm: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
  '2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
  inner: 'inset 0 2px 4px 0 rgb(0 0 0 / 0.05)',
  // Focus ring
  focus: '0 0 0 3px rgb(16 185 129 / 0.4)',
  // Card hover
  cardHover: '0 10px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.05)',
} as const;

// ============================================
// TRANSICIONES / ANIMACIONES
// ============================================

export const transitions = {
  duration: {
    fast: '100ms',
    normal: '150ms',
    slow: '200ms',
    slower: '300ms',
  },
  easing: {
    linear: 'linear',
    in: 'cubic-bezier(0.4, 0, 1, 1)',
    out: 'cubic-bezier(0, 0, 0.2, 1)',
    inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    // Spring-like
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  },
} as const;

// ============================================
// BREAKPOINTS (mobile-first)
// ============================================

export const breakpoints = {
  sm: '640px',   // tablets pequeños
  md: '768px',   // tablets
  lg: '1024px',  // laptops
  xl: '1280px',  // desktop
  '2xl': '1536px', // desktop grande
} as const;

// ============================================
// Z-INDEX SCALE
// ============================================

export const zIndex = {
  hide: -1,
  base: 0,
  dropdown: 100,
  sticky: 200,
  fixed: 300,
  modalBackdrop: 400,
  modal: 500,
  popover: 600,
  tooltip: 700,
  toast: 800,
} as const;

// ============================================
// COMPONENT TOKENS (tokens específicos por componente)
// ============================================

export const componentTokens = {
  // Button
  button: {
    height: {
      sm: '2rem',      // 32px
      md: '2.5rem',    // 40px (touch target ≥44px)
      lg: '3rem',      // 48px
    },
    padding: {
      sm: '0.5rem 0.75rem',
      md: '0.625rem 1rem',
      lg: '0.75rem 1.5rem',
    },
    fontSize: {
      sm: '0.8125rem', // 13px
      md: '0.875rem',  // 14px
      lg: '1rem',      // 16px
    },
  },

  // Input
  input: {
    height: '2.5rem',  // 40px (touch target)
    padding: '0.625rem 0.875rem',
    fontSize: '0.875rem',
    borderWidth: '1px',
  },

  // Card
  card: {
    padding: '1.5rem', // 24px
    paddingSm: '1rem', // 16px
    gap: '1rem',       // 16px
  },

  // Table
  table: {
    cellPadding: '0.75rem 1rem',     // 12px 16px
    cellPaddingCompact: '0.5rem 0.5rem', // 8px 8px
    headerHeight: '3rem',             // 48px
    rowMinHeight: '2.5rem',           // 40px
  },

  // Modal / Dialog
  dialog: {
    maxWidth: '32rem',   // 512px
    maxWidthSm: '24rem', // 384px
    padding: '1.5rem',
    borderRadius: '1rem', // 16px
  },

  // Badge / Tag
  badge: {
    height: '1.5rem',    // 24px
    padding: '0.25rem 0.5rem',
    fontSize: '0.75rem', // 12px
    borderRadius: '9999px',
  },

  // Tooltip
  tooltip: {
    fontSize: '0.8125rem', // 13px
    padding: '0.5rem 0.75rem',
    borderRadius: '0.5rem',
    gap: '0.375rem', // 6px
  },
} as const;

// ============================================
// UTILIDAD: Generar CSS Custom Properties
// ============================================

/**
 * Genera el string de CSS custom properties para inyectar en :root
 * Útil para SSR o para generar un archivo CSS estático
 */
export function generateCSSVariables(): string {
  const lines: string[] = [':root {'];

  // Colores semánticos
  Object.entries(colors.semantic.bg).forEach(([key, value]) => {
    lines.push(`  --color-bg-${key}: ${value};`);
  });
  Object.entries(colors.semantic.text).forEach(([key, value]) => {
    lines.push(`  --color-text-${key}: ${value};`);
  });
  Object.entries(colors.semantic.border).forEach(([key, value]) => {
    lines.push(`  --color-border-${key}: ${value};`);
  });
  Object.entries(colors.semantic.state).forEach(([key, value]) => {
    lines.push(`  --color-state-${key}: ${value};`);
  });

  // Espaciado
  Object.entries(spacing).forEach(([key, value]) => {
    lines.push(`  --spacing-${key}: ${value};`);
  });

  // Tipografía
  Object.entries(typography.fontSize).forEach(([key, value]) => {
    lines.push(`  --font-size-${key}: ${value[0]};`);
    lines.push(`  --line-height-${key}: ${value[1].lineHeight};`);
  });
  Object.entries(typography.fontWeight).forEach(([key, value]) => {
    lines.push(`  --font-weight-${key}: ${value};`);
  });

  // Radios
  Object.entries(borderRadius).forEach(([key, value]) => {
    lines.push(`  --radius-${key}: ${value};`);
  });

  // Sombras
  Object.entries(shadows).forEach(([key, value]) => {
    lines.push(`  --shadow-${key}: ${value};`);
  });

  // Transiciones
  Object.entries(transitions.duration).forEach(([key, value]) => {
    lines.push(`  --duration-${key}: ${value};`);
  });
  Object.entries(transitions.easing).forEach(([key, value]) => {
    lines.push(`  --easing-${key}: ${value};`);
  });

  // Breakpoints (para reference en JS)
  Object.entries(breakpoints).forEach(([key, value]) => {
    lines.push(`  --bp-${key}: ${value};`);
  });

  // Z-index
  Object.entries(zIndex).forEach(([key, value]) => {
    lines.push(`  --z-${key}: ${value};`);
  });

  // Component tokens
  Object.entries(componentTokens.button.height).forEach(([key, value]) => {
    lines.push(`  --btn-height-${key}: ${value};`);
  });
  Object.entries(componentTokens.input).forEach(([key, value]) => {
    lines.push(`  --input-${key}: ${value};`);
  });
  Object.entries(componentTokens.card).forEach(([key, value]) => {
    lines.push(`  --card-${key}: ${value};`);
  });

  lines.push('}');

  // Dark mode overrides
  lines.push('');
  lines.push('.dark {');
  lines.push('  --color-bg-primary: #18181b;');
  lines.push('  --color-bg-secondary: #27272a;');
  lines.push('  --color-bg-tertiary: #3f3f46;');
  lines.push('  --color-bg-inverse: #fafafa;');
  lines.push('  --color-bg-hover: #3f3f46;');
  lines.push('  --color-bg-active: #52525b;');
  lines.push('  --color-text-primary: #fafafa;');
  lines.push('  --color-text-secondary: #e4e4e7;');
  lines.push('  --color-text-tertiary: #a1a1aa;');
  lines.push('  --color-text-inverse: #18181b;');
  lines.push('  --color-text-muted: #71717a;');
  lines.push('  --color-text-link: #34d399;');
  lines.push('  --color-text-linkHover: #6ee7b7;');
  lines.push('  --color-border-light: #3f3f46;');
  lines.push('  --color-border-medium: #52525b;');
  lines.push('  --color-border-dark: #71717a;');
  lines.push('  --color-state-successBg: #064e3b;');
  lines.push('  --color-state-successText: #a7f3d0;');
  lines.push('  --color-state-warningBg: #451a03;');
  lines.push('  --color-state-warningText: #fde68a;');
  lines.push('  --color-state-errorBg: #450a0a;');
  lines.push('  --color-state-errorText: #fca5a5;');
  lines.push('  --color-state-infoBg: #172554;');
  lines.push('  --color-state-infoText: #bfdbfe;');
  lines.push('}');

  return lines.join('\n');
}

// ============================================
// TIPOS PARA TYPESCRIPT
// ============================================

export type ColorScale = keyof typeof colors.brand;
export type SemanticColorKey = keyof typeof colors.semantic.bg;
export type SpacingKey = keyof typeof spacing;
export type FontSizeKey = keyof typeof typography.fontSize;
export type FontWeightKey = keyof typeof typography.fontWeight;
export type RadiusKey = keyof typeof borderRadius;
export type ShadowKey = keyof typeof shadows;
export type DurationKey = keyof typeof transitions.duration;
export type EasingKey = keyof typeof transitions.easing;
export type BreakpointKey = keyof typeof breakpoints;
export type ZIndexKey = keyof typeof zIndex;
export type CategoryName = keyof typeof colors.semantic.category;