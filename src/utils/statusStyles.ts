import { ColorEstado, EstadoSimpleConfig } from '../types';

export interface EstadoVisualStyle {
  bg: string;
  text: string;
  border: string;
}

const COLOR_MAP: Record<ColorEstado, EstadoVisualStyle> = {
  emerald: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/50',
    text: 'text-emerald-800 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800/80',
  },
  amber: {
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    text: 'text-amber-800 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800/80',
  },
  rose: {
    bg: 'bg-rose-50 dark:bg-rose-950/50',
    text: 'text-rose-800 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-800/80',
  },
  blue: {
    bg: 'bg-blue-50 dark:bg-blue-950/50',
    text: 'text-blue-800 dark:text-blue-300',
    border: 'border-blue-200 dark:border-blue-800/80',
  },
  purple: {
    bg: 'bg-purple-50 dark:bg-purple-950/50',
    text: 'text-purple-800 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-800/80',
  },
  slate: {
    bg: 'bg-slate-100 dark:bg-slate-800/70',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-200 dark:border-slate-700',
  },
};

export function getEstadoStyleByName(
  estadoNombre: string,
  estadosConfig: EstadoSimpleConfig[]
): EstadoVisualStyle {
  const found = estadosConfig.find((e) => e.nombre === estadoNombre);
  if (!found) return COLOR_MAP.slate;
  return COLOR_MAP[found.color] || COLOR_MAP.slate;
}

export function getComplianceColorHex(pct: number): string {
  if (pct >= 90) return '#16a34a'; // verde >= 90%
  if (pct >= 70) return '#d97706'; // amarillo 70-89%
  return '#dc2626'; // rojo < 70%
}

export function getComplianceTextClass(pct: number): string {
  if (pct >= 90) return 'text-emerald-700 dark:text-emerald-400';
  if (pct >= 70) return 'text-amber-700 dark:text-amber-400';
  return 'text-rose-700 dark:text-rose-400';
}

export function formatPct(entregados: number, totalEsperado: number): {
  pctNumber: number;
  pctLabel: string;
} {
  if (totalEsperado <= 0) {
    return { pctNumber: 0, pctLabel: '0.0%' };
  }
  const raw = (entregados / totalEsperado) * 100;
  const rounded = Math.round(raw * 10) / 10;
  return {
    pctNumber: rounded,
    pctLabel: `${rounded.toFixed(1)}%`,
  };
}

export const COLOR_OPTIONS: { value: ColorEstado; label: string }[] = [
  { value: 'emerald', label: 'Verde' },
  { value: 'blue', label: 'Azul' },
  { value: 'purple', label: 'Morado' },
  { value: 'amber', label: 'Amarillo / Ámbar' },
  { value: 'rose', label: 'Rojo' },
  { value: 'slate', label: 'Gris' },
];
