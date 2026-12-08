import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Docente, InstitucionConfig } from '../types';
import { formatFechaEcuador, formatFechaLargaEcuador, getTodayISO } from './dateUtils';
import { saveOrShareBlob } from './exportUtils';
import { formatPct } from './statusStyles';

export interface InformeFilaExport {
  numero: number;
  docente: Docente;
  entrego: boolean;
  estado: string;
  fechaEntrega: string;
  observacion: string;
}

export interface InformeAreaBloqueExport {
  areaId: string;
  areaNombre: string;
  areaColor?: string;
  jefeAreaNombre?: string;
  filas: InformeFilaExport[];
}

export interface InformeExportPayload {
  tituloSeccion: string;
  subtituloFiltro: string;
  seccionNombre?: string;
  periodoNombre?: string;
  filas: InformeFilaExport[];
  jefeAreaNombre?: string;
  areasSecciones?: InformeAreaBloqueExport[];
}

export function sanitizeSegment(raw: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'General';
}

export function buildInformeFilename(
  payload: InformeExportPayload,
  ext: 'pdf' | 'xlsx'
): string {
  const secSeg = sanitizeSegment(payload.seccionNombre || payload.tituloSeccion);
  const detSource =
    payload.periodoNombre ||
    payload.subtituloFiltro.split('·')[0] ||
    'Cumplimiento';
  const detSeg = sanitizeSegment(detSource);
  return `Informe_${secSeg}_${detSeg}_${getTodayISO()}.${ext}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [30, 58, 138];
}

export interface LoadedImageInfo {
  dataUrl: string;
  width: number;
  height: number;
  format: 'PNG' | 'JPEG' | 'WEBP';
}

export async function loadImageForPdf(dataUrl?: string): Promise<LoadedImageInfo | null> {
  if (!dataUrl) return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Invalid logo'));
      image.src = dataUrl;
    });
    const format: LoadedImageInfo['format'] = dataUrl.startsWith('data:image/jpeg')
      ? 'JPEG'
      : dataUrl.startsWith('data:image/webp')
      ? 'WEBP'
      : 'PNG';
    return {
      dataUrl,
      width: img.naturalWidth || img.width || 100,
      height: img.naturalHeight || img.height || 100,
      format,
    };
  } catch {
    return null;
  }
}

export async function loadInstitutionalLogos(institucion: InstitucionConfig): Promise<{
  leftLogo: LoadedImageInfo | null;
  rightLogo: LoadedImageInfo | null;
}> {
  const leftLogoSrc = institucion.logoIzquierdo || institucion.logoBase64 || '';
  const rightLogoSrc = institucion.logoDerecho || '';
  const [leftLogo, rightLogo] = await Promise.all([
    loadImageForPdf(leftLogoSrc),
    loadImageForPdf(rightLogoSrc),
  ]);
  return { leftLogo, rightLogo };
}

export function drawInstitutionalPdfHeaderAndFooter(params: {
  doc: jsPDF;
  institucion: InstitucionConfig;
  leftLogo: LoadedImageInfo | null;
  rightLogo: LoadedImageInfo | null;
  pageNum: number;
  totalPages: number;
  footerLeftText?: string;
}): void {
  const {
    doc,
    institucion,
    leftLogo,
    rightLogo,
    pageNum,
    totalPages,
    footerLeftText,
  } = params;
  const pageW = 210;
  const pageH = 297;
  const marginX = 15;
  const contentW = pageW - marginX * 2; // 180 mm
  const brandRgb = hexToRgb(institucion.colorPrimario || '#1e3a8a');

  // 70 px ≈ 18.52 mm de alto
  const logoBoxH = 18.5;
  const logoMaxW = 28;
  const headerTopY = 15;
  const dividerY = 38.5;

  doc.setPage(pageNum);

  if (leftLogo) {
    const ratio = leftLogo.width / Math.max(1, leftLogo.height);
    let drawH = logoBoxH;
    let drawW = drawH * ratio;
    if (drawW > logoMaxW) {
      drawW = logoMaxW;
      drawH = drawW / Math.max(0.1, ratio);
    }
    const drawY = headerTopY + (logoBoxH - drawH) / 2;
    doc.addImage(leftLogo.dataUrl, leftLogo.format, marginX, drawY, drawW, drawH);
  }

  if (rightLogo) {
    const ratio = rightLogo.width / Math.max(1, rightLogo.height);
    let drawH = logoBoxH;
    let drawW = drawH * ratio;
    if (drawW > logoMaxW) {
      drawW = logoMaxW;
      drawH = drawW / Math.max(0.1, ratio);
    }
    const drawX = pageW - marginX - drawW;
    const drawY = headerTopY + (logoBoxH - drawH) / 2;
    doc.addImage(rightLogo.dataUrl, rightLogo.format, drawX, drawY, drawW, drawH);
  }

  const centerX = pageW / 2;
  const centerMaxW = contentW - logoMaxW * 2 - 8;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  const nombreLines = doc.splitTextToSize(
    (institucion.nombre || 'INSTITUCIÓN EDUCATIVA').toUpperCase(),
    centerMaxW
  ) as string[];
  const clippedNombre = nombreLines.slice(0, 2);
  let textY = headerTopY + 4;
  clippedNombre.forEach((line) => {
    doc.text(line, centerX, textY, { align: 'center' });
    textY += 4.3;
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  doc.text(`Código AMIE: ${institucion.codigoAmie || '—'}`, centerX, textY, {
    align: 'center',
  });
  textY += 3.8;
  doc.text(`Año Lectivo ${institucion.anioLectivo || '—'}`, centerX, textY, {
    align: 'center',
  });
  textY += 4.0;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text('COORDINACIÓN PEDAGÓGICA', centerX, textY, { align: 'center' });

  doc.setDrawColor(brandRgb[0], brandRgb[1], brandRgb[2]);
  doc.setLineWidth(0.5);
  doc.line(marginX, dividerY, pageW - marginX, dividerY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  if (footerLeftText) {
    doc.text(footerLeftText, marginX, pageH - 8, { align: 'left' });
    doc.text(`Página ${pageNum} de ${totalPages}`, pageW - marginX, pageH - 8, {
      align: 'right',
    });
  } else {
    doc.text(`Página ${pageNum} de ${totalPages}`, centerX, pageH - 8, {
      align: 'center',
    });
  }
}

export async function generateInformePdf(
  institucion: InstitucionConfig,
  data: InformeExportPayload
): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 15;
  const contentW = pageW - marginX * 2; // 180 mm
  const brandRgb = hexToRgb(institucion.colorPrimario || '#1e3a8a');

  const { leftLogo, rightLogo } = await loadInstitutionalLogos(institucion);
  const repeatingTopMargin = 43;

  const isMultiArea = Array.isArray(data.areasSecciones);
  const allRows = isMultiArea
    ? (data.areasSecciones || []).flatMap((b) => b.filas)
    : data.filas;

  const totalEsperado = allRows.length;
  const totalEntregados = allRows.filter((f) => f.entrego).length;
  const pendientes = isMultiArea
    ? (data.areasSecciones || []).flatMap((b) =>
        b.filas
          .filter((f) => !f.entrego)
          .map((f) => ({ fila: f, areaNombre: b.areaNombre }))
      )
    : data.filas
        .filter((f) => !f.entrego)
        .map((f) => ({ fila: f, areaNombre: '' }));
  const { pctLabel } = formatPct(totalEntregados, totalEsperado);
  const ciudad = institucion.ciudad?.trim() || 'Quito';
  const fechaTexto = `${ciudad}, ${formatFechaLargaEcuador()}`;

  const drawPageHeaderAndFooter = (pageNum: number, totalPages: number) => {
    drawInstitutionalPdfHeaderAndFooter({
      doc,
      institucion,
      leftLogo,
      rightLogo,
      pageNum,
      totalPages,
    });
  };

  // Título, período/evaluación y ciudad + fecha en página 1 debajo de la línea divisoria
  let cursorY = 44.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(
    `INFORME DE CUMPLIMIENTO – ${data.tituloSeccion.toUpperCase()}`,
    contentW
  ) as string[];
  titleLines.forEach((line) => {
    doc.text(line, pageW / 2, cursorY, { align: 'center' });
    cursorY += 4.8;
  });

  if (data.subtituloFiltro) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const subLines = doc.splitTextToSize(data.subtituloFiltro, contentW) as string[];
    subLines.forEach((line) => {
      doc.text(line, pageW / 2, cursorY, { align: 'center' });
      cursorY += 4.2;
    });
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(fechaTexto, pageW / 2, cursorY, { align: 'center' });
  cursorY += 6;

  const tableHead = [['N°', 'Docente', 'Entregó', 'Estado', 'Fecha', 'Observación']];
  const mapRowsToBody = (rows: InformeFilaExport[]) =>
    rows.map((f) => [
      String(f.numero),
      `${f.docente.titulo ? f.docente.titulo + ' ' : ''}${f.docente.apellidosNombres}`,
      f.entrego ? 'Sí' : 'No',
      f.estado || (f.entrego ? 'Entregado' : 'Pendiente'),
      f.fechaEntrega ? formatFechaEcuador(f.fechaEntrega) : '—',
      f.observacion || '—',
    ]);

  const commonTableConfig = {
    theme: 'striped' as const,
    margin: { top: repeatingTopMargin, left: marginX, right: marginX, bottom: 18 },
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [30, 41, 59] as [number, number, number],
      lineColor: [226, 232, 240] as [number, number, number],
      lineWidth: 0.1,
      overflow: 'linebreak' as const,
    },
    headStyles: {
      fillColor: brandRgb,
      textColor: [255, 255, 255] as [number, number, number],
      fontStyle: 'bold' as const,
      fontSize: 8.2,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252] as [number, number, number],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' as const },
      1: { cellWidth: 56 },
      2: { cellWidth: 17, halign: 'center' as const },
      3: { cellWidth: 30 },
      4: { cellWidth: 22, halign: 'center' as const },
      5: { cellWidth: 45 },
    },
  };

  type DocWithAutoTable = jsPDF & { lastAutoTable?: { finalY?: number } };

  if (isMultiArea) {
    const bloques = data.areasSecciones || [];
    if (bloques.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text('No hay áreas vinculadas a esta evaluación general.', pageW / 2, cursorY + 6, {
        align: 'center',
      });
      cursorY += 14;
    } else {
      bloques.forEach((bloque) => {
        if (cursorY > 240) {
          doc.addPage();
          cursorY = repeatingTopMargin;
        }
        const bTotal = bloque.filas.length;
        const bEntregados = bloque.filas.filter((f) => f.entrego).length;
        const bPct = formatPct(bEntregados, bTotal).pctLabel;

        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(marginX, cursorY, contentW, 11, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(bloque.areaNombre.toUpperCase(), marginX + 3, cursorY + 4.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(71, 85, 105);
        doc.text(
          `Jefe de Área: ${bloque.jefeAreaNombre || 'Sin designar'}`,
          marginX + 3,
          cursorY + 9
        );

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(
          `Entregaron: ${bEntregados}/${bTotal} (${bPct})`,
          pageW - marginX - 3,
          cursorY + 6.5,
          { align: 'right' }
        );

        cursorY += 12.5;

        autoTable(doc, {
          ...commonTableConfig,
          startY: cursorY,
          head: tableHead,
          body:
            bloque.filas.length > 0
              ? mapRowsToBody(bloque.filas)
              : [['—', 'Sin participantes registrados en esta área.', '—', '—', '—', '—']],
        });

        cursorY = ((doc as DocWithAutoTable).lastAutoTable?.finalY || cursorY + 20) + 6;
      });
    }
  } else {
    autoTable(doc, {
      ...commonTableConfig,
      startY: cursorY,
      head: tableHead,
      body:
        data.filas.length > 0
          ? mapRowsToBody(data.filas)
          : [['—', 'No hay docentes o registros para mostrar.', '—', '—', '—', '—']],
    });
    cursorY = ((doc as DocWithAutoTable).lastAutoTable?.finalY || cursorY + 20) + 7;
  }

  // Resumen de cumplimiento
  if (cursorY > 250) {
    doc.addPage();
    cursorY = repeatingTopMargin;
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, cursorY, contentW, 16, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('RESUMEN DE CUMPLIMIENTO', marginX + 3, cursorY + 5);

  const colW = contentW / 4;
  const stats = [
    { label: 'Total docentes', val: String(totalEsperado) },
    { label: 'Entregaron', val: String(totalEntregados) },
    { label: 'No entregaron', val: String(pendientes.length) },
    { label: '% Cumplimiento', val: pctLabel },
  ];
  stats.forEach((st, idx) => {
    const cx = marginX + colW * idx + colW / 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(st.label, cx, cursorY + 10, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(st.val, cx, cursorY + 14.2, { align: 'center' });
  });

  cursorY += 21;

  // Lista de docentes pendientes
  if (cursorY > 260) {
    doc.addPage();
    cursorY = repeatingTopMargin;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`DOCENTES PENDIENTES (${pendientes.length})`, marginX, cursorY);
  cursorY += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);

  if (pendientes.length === 0) {
    doc.text('No existen docentes pendientes de entrega.', marginX, cursorY);
    cursorY += 6;
  } else {
    pendientes.forEach((item, idx) => {
      if (cursorY > 274) {
        doc.addPage();
        cursorY = repeatingTopMargin;
      }
      const d = item.fila.docente;
      const nombre = `${d.titulo ? d.titulo + ' ' : ''}${d.apellidosNombres}`;
      const texto = item.areaNombre
        ? `${idx + 1}. ${nombre} (${item.areaNombre})`
        : `${idx + 1}. ${nombre}`;
      const lines = doc.splitTextToSize(texto, contentW) as string[];
      lines.forEach((line) => {
        if (cursorY > 274) {
          doc.addPage();
          cursorY = repeatingTopMargin;
        }
        doc.text(line, marginX + 2, cursorY);
        cursorY += 4;
      });
    });
    cursorY += 3;
  }

  // Firmas al final
  const uniqueJefesMultiArea = isMultiArea
    ? Array.from(
        new Map(
          (data.areasSecciones || [])
            .filter((b) => Boolean(b.jefeAreaNombre))
            .map((b) => [b.jefeAreaNombre!, b.areaNombre])
        ).entries()
      )
    : [];

  const firmasPrincipales: Array<{ nombre: string; cargo: string }> = [
    {
      nombre: institucion.nombreCoordinador || 'Coordinador/a Pedagógico/a',
      cargo: 'Coordinación Pedagógica',
    },
    ...(data.jefeAreaNombre
      ? [{ nombre: data.jefeAreaNombre, cargo: 'Jefe de Área' }]
      : []),
    {
      nombre: institucion.nombreRector || 'Rector/a',
      cargo: 'Rectorado',
    },
  ];

  const extraJefeRows =
    uniqueJefesMultiArea.length > 0 ? Math.ceil(uniqueJefesMultiArea.length / 3) : 0;
  const neededSignHeight = 28 + extraJefeRows * 24;

  if (cursorY + neededSignHeight > pageH - 18) {
    doc.addPage();
    cursorY = repeatingTopMargin + 4;
  } else {
    cursorY += 12;
  }

  const drawSignatureRow = (
    items: Array<{ nombre: string; cargo: string }>,
    y: number
  ) => {
    const count = items.length;
    const slotW = contentW / count;
    const lineW = Math.min(54, slotW - 8);
    items.forEach((sig, i) => {
      const cx = marginX + slotW * i + slotW / 2;
      doc.setDrawColor(51, 65, 85);
      doc.setLineWidth(0.35);
      doc.line(cx - lineW / 2, y, cx + lineW / 2, y);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(15, 23, 42);
      const nameLines = doc.splitTextToSize(
        sig.nombre.toUpperCase(),
        slotW - 4
      ) as string[];
      let ny = y + 4;
      nameLines.slice(0, 2).forEach((ln) => {
        doc.text(ln, cx, ny, { align: 'center' });
        ny += 3.4;
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(sig.cargo, cx, ny, { align: 'center' });
    });
  };

  drawSignatureRow(firmasPrincipales, cursorY + 8);
  cursorY += 24;

  if (uniqueJefesMultiArea.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(71, 85, 105);
    doc.text('JEFES DE ÁREA RESPONSABLES', pageW / 2, cursorY + 2, {
      align: 'center',
    });
    cursorY += 12;

    for (let i = 0; i < uniqueJefesMultiArea.length; i += 3) {
      if (cursorY + 20 > pageH - 18) {
        doc.addPage();
        cursorY = repeatingTopMargin + 10;
      }
      const chunk = uniqueJefesMultiArea.slice(i, i + 3).map(([jefe, area]) => ({
        nombre: jefe,
        cargo: `Jefe de Área · ${area}`,
      }));
      drawSignatureRow(chunk, cursorY);
      cursorY += 22;
    }
  }

  // Dibujar encabezado repetido y pie "Página X de Y" en todas las páginas
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    drawPageHeaderAndFooter(p, totalPages);
  }

  const filename = buildInformeFilename(data, 'pdf');
  const pdfBlob = doc.output('blob');
  await saveOrShareBlob(pdfBlob, filename, data.tituloSeccion);
  return filename;
}

export async function generateInformeExcel(
  institucion: InstitucionConfig,
  data: InformeExportPayload
): Promise<string> {
  const isMultiArea = Array.isArray(data.areasSecciones);
  const allRows = isMultiArea
    ? (data.areasSecciones || []).flatMap((b) => b.filas)
    : data.filas;

  const totalEsperado = allRows.length;
  const totalEntregados = allRows.filter((f) => f.entrego).length;
  const pendientesCount = totalEsperado - totalEntregados;
  const { pctLabel } = formatPct(totalEntregados, totalEsperado);
  const ciudad = institucion.ciudad?.trim() || 'Quito';
  const fechaTexto = `${ciudad}, ${formatFechaLargaEcuador()}`;

  const headers = ['N°', 'Docente', 'Entregó', 'Estado', 'Fecha', 'Observación'];

  // Primeras filas: institución, AMIE, año lectivo, título y fecha
  const sheetRows: (string | number | boolean)[][] = [
    [(institucion.nombre || 'INSTITUCIÓN EDUCATIVA').toUpperCase()],
    [`Código AMIE: ${institucion.codigoAmie || '—'} · Año Lectivo: ${institucion.anioLectivo || '—'}`],
    [`INFORME DE CUMPLIMIENTO – ${data.tituloSeccion.toUpperCase()}`],
    [`${data.subtituloFiltro ? `${data.subtituloFiltro} · ` : ''}${fechaTexto}`],
    [],
  ];

  const dataRowsForWidth: (string | number | boolean)[][] = [headers];

  if (isMultiArea) {
    (data.areasSecciones || []).forEach((bloque) => {
      const bTotal = bloque.filas.length;
      const bEntregados = bloque.filas.filter((f) => f.entrego).length;
      const bPct = formatPct(bEntregados, bTotal).pctLabel;

      sheetRows.push([
        `ÁREA: ${bloque.areaNombre}`,
        `Jefe de Área: ${bloque.jefeAreaNombre || 'Sin designar'}`,
        '',
        '',
        '',
        '',
      ]);
      sheetRows.push(headers);

      bloque.filas.forEach((f) => {
        const row = [
          f.numero,
          `${f.docente.titulo ? f.docente.titulo + ' ' : ''}${f.docente.apellidosNombres}`,
          f.entrego ? 'Sí' : 'No',
          f.estado || (f.entrego ? 'Entregado' : 'Pendiente'),
          f.fechaEntrega ? formatFechaEcuador(f.fechaEntrega) : '—',
          f.observacion || '—',
        ];
        sheetRows.push(row);
        dataRowsForWidth.push(row);
      });

      const subRow = [
        'SUBTOTAL',
        `${bloque.areaNombre}: Entregaron ${bEntregados} de ${bTotal}`,
        `Pendientes: ${bTotal - bEntregados}`,
        `Cumplimiento: ${bPct}`,
        '',
        '',
      ];
      sheetRows.push(subRow);
      dataRowsForWidth.push(subRow);
      sheetRows.push([]);
    });

    const totalRow = [
      'TOTAL GENERAL',
      `Total docentes: ${totalEsperado} · Entregaron: ${totalEntregados}`,
      `Pendientes: ${pendientesCount}`,
      `% Cumplimiento: ${pctLabel}`,
      '',
      '',
    ];
    sheetRows.push(totalRow);
    dataRowsForWidth.push(totalRow);
  } else {
    sheetRows.push(headers);
    data.filas.forEach((f) => {
      const row = [
        f.numero,
        `${f.docente.titulo ? f.docente.titulo + ' ' : ''}${f.docente.apellidosNombres}`,
        f.entrego ? 'Sí' : 'No',
        f.estado || (f.entrego ? 'Entregado' : 'Pendiente'),
        f.fechaEntrega ? formatFechaEcuador(f.fechaEntrega) : '—',
        f.observacion || '—',
      ];
      sheetRows.push(row);
      dataRowsForWidth.push(row);
    });

    sheetRows.push([]);
    const totalRow = [
      'TOTALES',
      `Total docentes: ${totalEsperado} · Entregaron: ${totalEntregados}`,
      `Pendientes: ${pendientesCount}`,
      `% Cumplimiento: ${pctLabel}`,
      '',
      '',
    ];
    sheetRows.push(totalRow);
    dataRowsForWidth.push(totalRow);
  }

  const worksheet = XLSX.utils.aoa_to_sheet(sheetRows);

  // Ajustar columnas al contenido de la tabla
  worksheet['!cols'] = headers.map((h, colIdx) => {
    const maxLen = Math.max(
      h.length,
      ...dataRowsForWidth.map((r) => String(r[colIdx] ?? '').length)
    );
    const minW = colIdx === 0 ? 7 : colIdx === 2 ? 11 : 14;
    return { wch: Math.min(Math.max(maxLen + 3, minW), 48) };
  });

  const workbook = XLSX.utils.book_new();
  const sheetName = (data.seccionNombre || 'Informe').slice(0, 31);
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const filename = buildInformeFilename(data, 'xlsx');
  const xlsxArray = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const xlsxBlob = new Blob([xlsxArray], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  await saveOrShareBlob(xlsxBlob, filename, data.tituloSeccion);
  return filename;
}
