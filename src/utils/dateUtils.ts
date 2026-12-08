export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatFechaEcuador(isoDate?: string): string {
  if (!isoDate) return '—';
  const clean = isoDate.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatFechaLargaEcuador(date = new Date()): string {
  return date.toLocaleDateString('es-EC', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function isDueThisWeek(fechaLimite?: string): boolean {
  if (!fechaLimite) return false;
  const target = new Date(`${fechaLimite.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(target.getTime())) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const endOfWindow = new Date(today);
  endOfWindow.setDate(today.getDate() + 7);
  endOfWindow.setHours(23, 59, 59, 999);

  return target >= today && target <= endOfWindow;
}

export function isOverdue(fechaLimite?: string): boolean {
  if (!fechaLimite) return false;
  const target = new Date(`${fechaLimite.slice(0, 10)}T23:59:59`);
  if (Number.isNaN(target.getTime())) return false;
  const today = new Date();
  return target < today;
}
