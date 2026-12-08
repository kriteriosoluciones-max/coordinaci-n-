import * as XLSX from 'xlsx';
import { Docente, InstitucionConfig } from '../types';
import { formatFechaEcuador } from './dateUtils';

export function exportCsvFile(
  filename: string,
  headers: string[],
  rows: (string | number | boolean)[][]
): void {
  const escapeCell = (val: string | number | boolean) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };
  const csvLines = [
    headers.map(escapeCell).join(';'),
    ...rows.map((r) => r.map(escapeCell).join(';')),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  void saveOrShareBlob(blob, filename, filename);
}

export function exportXlsxFile(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number | boolean)[][]
): void {
  const data = [headers, ...rows];
  const worksheet = XLSX.utils.aoa_to_sheet(data);
  const colWidths = headers.map((h, i) => {
    const maxLen = Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length));
    return { wch: Math.min(Math.max(maxLen + 3, 12), 45) };
  });
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  void saveOrShareBlob(blob, filename, filename);
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function saveOrShareBlob(
  blob: Blob,
  filename: string,
  title?: string
): Promise<'shared' | 'downloaded'> {
  const isMobileViewport =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 ||
      /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || ''));

  if (
    isMobileViewport &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    try {
      const file = new File([blob], filename, {
        type: blob.type || 'application/octet-stream',
      });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: title || filename,
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
      // Fall back to regular download if share fails
    }
  }

  triggerDownload(blob, filename);
  return 'downloaded';
}

export function parseDocentesCsv(csvText: string, existingCount: number): Omit<Docente, 'id'>[] {
  const cleanText = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleanText) return [];

  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const parseLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ';' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const firstCols = parseLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader = firstCols.some(
    (c) =>
      c.includes('cedula') ||
      c.includes('cédula') ||
      c.includes('docente') ||
      c.includes('apellidos')
  );

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const imported: Omit<Docente, 'id'>[] = [];

  dataLines.forEach((line, idx) => {
    const cols = parseLine(line);
    if (cols.length < 2) return;

    const numParsed = parseInt(cols[0], 10);
    const numero = Number.isNaN(numParsed) ? existingCount + idx + 1 : numParsed;
    const cedula = (cols[1] || '').replace(/\s+/g, '');
    const apellidosNombres = (cols[2] || '').toUpperCase();
    if (!cedula && !apellidosNombres) return;

    const titulo = cols[3] || '';
    const jornada = cols[4] || '';
    const areas = cols[5]
      ? cols[5]
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const cursos = cols[6] || '';
    const correo = cols[7] || '';
    const celular = cols[8] || '';
    const estadoRaw = (cols[9] || 'Activo').toLowerCase();
    const estado = estadoRaw.includes('inact') ? 'Inactivo' : 'Activo';

    imported.push({
      numero,
      cedula,
      apellidosNombres,
      titulo,
      jornada,
      areas,
      cursos,
      correo,
      celular,
      estado,
    });
  });

  return imported;
}

export interface PendienteItemResumen {
  seccion: string;
  documento: string;
  fechaLimite?: string;
  estado?: string;
  observacion?: string;
}

export function buildWhatsAppReminderV2(params: {
  docente: Docente;
  pendientes: PendienteItemResumen[];
  institucion: InstitucionConfig;
}): string {
  const { docente, pendientes, institucion } = params;
  const saludoNombre = `${docente.titulo ? docente.titulo + ' ' : ''}${docente.apellidosNombres}`;
  const lineas = pendientes.map((item, idx) => {
    const limite = item.fechaLimite ? ` · Límite: ${formatFechaEcuador(item.fechaLimite)}` : '';
    const est = item.estado ? ` (${item.estado})` : '';
    const obs = item.observacion ? ` · Obs: ${item.observacion}` : '';
    return `${idx + 1}. *${item.seccion}*: ${item.documento}${est}${limite}${obs}`;
  });

  return [
    `Estimado/a *${saludoNombre}*,`,
    `Reciba un cordial saludo de *Coordinación Pedagógica* (${institucion.nombre}).`,
    ``,
    `Le recordamos gentilmente los siguientes documentos pendientes de entrega:`,
    ...lineas,
    ``,
    `Agradecemos su pronta gestión. Saludos cordiales.`,
    `_${institucion.nombreCoordinador}_`,
  ].join('\n');
}
