import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ComunicadoOficial, Docente, EntregaEstadoEntry, InstitucionConfig } from '../types';
import { formatFechaEcuador, formatFechaLargaEcuador, getTodayISO } from './dateUtils';
import { saveOrShareBlob } from './exportUtils';
import {
  drawInstitutionalPdfHeaderAndFooter,
  hexToRgb,
  loadInstitutionalLogos,
  sanitizeSegment,
} from './reportExport';

type DocWithAutoTable = jsPDF & { lastAutoTable?: { finalY?: number } };

export interface HojaFirmasRevisionItem {
  id: string;
  nombre: string;
  tipo: string;
  alcance: 'todos' | 'area';
  areaNombre?: string;
  fechaLimite?: string;
  docentes: Docente[];
  entregas?: Record<string, EntregaEstadoEntry>;
}

export interface HojaFirmasRevisionPayload {
  revisiones: HojaFirmasRevisionItem[];
  jornada: string;
}

export function buildHojaFirmasRevisionFilename(nombreLabel: string): string {
  const nomSeg = sanitizeSegment(nombreLabel);
  return `HojaRevision_${nomSeg}_${getTodayISO()}.pdf`;
}

export async function generateHojaFirmasRevisionPdf(
  institucion: InstitucionConfig,
  payload: HojaFirmasRevisionPayload
): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 15;
  const contentW = pageW - marginX * 2;
  const repeatingTopMargin = 43;
  const bottomLimit = pageH - 16;
  const brandRgb = hexToRgb(institucion.colorPrimario || '#1e3a8a');

  const { leftLogo, rightLogo } = await loadInstitutionalLogos(institucion);

  payload.revisiones.forEach((rev, revIdx) => {
    if (revIdx > 0) {
      doc.addPage();
    }

    let cursorY = repeatingTopMargin + 2;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('HOJA DE CONTROL DE REVISIÓN DE DOCUMENTOS', pageW / 2, cursorY, {
      align: 'center',
    });
    cursorY += 5.2;

    const fechaLimiteLabel = rev.fechaLimite
      ? formatFechaEcuador(rev.fechaLimite)
      : 'Sin fecha límite';
    const subParts = [
      `Documento: ${rev.nombre} (${rev.tipo})`,
      rev.alcance === 'area' && rev.areaNombre
        ? `Área: ${rev.areaNombre}`
        : 'Alcance: Todos los docentes',
      `Fecha límite: ${fechaLimiteLabel}`,
    ];
    if (payload.jornada && payload.jornada !== 'Todas') {
      subParts.push(`Jornada: ${payload.jornada}`);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(51, 65, 85);
    const subLines = doc.splitTextToSize(subParts.join('  ·  '), contentW) as string[];
    subLines.forEach((ln) => {
      doc.text(ln, pageW / 2, cursorY, { align: 'center' });
      cursorY += 4.2;
    });
    cursorY += 2.5;

    autoTable(doc, {
      theme: 'grid',
      startY: cursorY,
      margin: { top: repeatingTopMargin, left: marginX, right: marginX, bottom: 16 },
      head: [
        [
          'N°',
          'Apellidos y nombres',
          'Estado / Revisión',
          'Fecha',
          'Firma del docente',
          'Observación',
        ],
      ],
      body:
        rev.docentes.length > 0
          ? rev.docentes.map((d, idx) => {
              const reg = rev.entregas?.[d.id];
              const entrego = Boolean(reg?.entregado);
              const estadoStr = reg?.estado || (entrego ? 'Entregado' : '');
              const fechaStr = reg?.fecha ? formatFechaEcuador(reg.fecha) : '';
              const obsStr = reg?.observacion || '';
              return [
                String(idx + 1),
                `${d.titulo ? d.titulo + ' ' : ''}${d.apellidosNombres}`,
                estadoStr,
                fechaStr,
                '',
                obsStr,
              ];
            })
          : [['—', 'No hay docentes activos para el filtro seleccionado.', '', '', '', '']],
      styles: {
        font: 'helvetica',
        fontSize: 8.1,
        cellPadding: 2,
        textColor: [30, 41, 59],
        lineColor: [180, 192, 208],
        lineWidth: 0.2,
        valign: 'middle',
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: brandRgb,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.8,
        halign: 'center',
        valign: 'middle',
        minCellHeight: 8,
      },
      bodyStyles: {
        minCellHeight: 12,
        valign: 'middle',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 46 },
        2: { cellWidth: 32 },
        3: { cellWidth: 22, halign: 'center' },
        4: { cellWidth: 34 },
        5: { cellWidth: 36 },
      },
    });

    const finalY = (doc as DocWithAutoTable).lastAutoTable?.finalY || cursorY + 20;
    let signY = finalY + 12;
    if (signY + 26 > bottomLimit) {
      doc.addPage();
      signY = repeatingTopMargin + 10;
    }

    const centerX = pageW / 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('REVISADO / RECIBIDO POR:', centerX, signY, { align: 'center' });

    const lineY = signY + 14;
    doc.setDrawColor(51, 65, 85);
    doc.setLineWidth(0.35);
    doc.line(centerX - 38, lineY, centerX + 38, lineY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      (institucion.nombreCoordinador || 'COORDINADOR/A PEDAGÓGICO/A').toUpperCase(),
      centerX,
      lineY + 4.4,
      { align: 'center' }
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text('Coordinador/a Pedagógico/a', centerX, lineY + 8.4, { align: 'center' });
  });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    drawInstitutionalPdfHeaderAndFooter({
      doc,
      institucion,
      leftLogo,
      rightLogo,
      pageNum: p,
      totalPages,
    });
  }

  const nombreLabel =
    payload.revisiones.length === 1 ? payload.revisiones[0].nombre : 'Varias';
  const filename = buildHojaFirmasRevisionFilename(nombreLabel);
  await saveOrShareBlob(
    doc.output('blob'),
    filename,
    'Hoja de firmas - Revisión de Documentos'
  );
  return filename;
}

export function buildComunicadoFilename(com: Pick<ComunicadoOficial, 'tipo' | 'numero' | 'fecha'>): string {
  const numSeg = sanitizeSegment(com.numero);
  const fechaSeg = sanitizeSegment(com.fecha || getTodayISO());
  return `${numSeg}_${fechaSeg}.pdf`;
}

export async function generateComunicadoPdf(
  institucion: InstitucionConfig,
  com: ComunicadoOficial
): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 20;
  const contentW = pageW - marginX * 2; // 170 mm
  const repeatingTopMargin = 45;
  const bottomLimit = pageH - 20;
  const brandRgb = hexToRgb(institucion.colorPrimario || '#1e3a8a');

  const { leftLogo, rightLogo } = await loadInstitutionalLogos(institucion);

  const ensureSpace = (neededH: number, currentY: number): number => {
    if (currentY + neededH > bottomLimit) {
      doc.addPage();
      return repeatingTopMargin;
    }
    return currentY;
  };

  let cursorY = 47;

  const tituloDoc =
    com.tipo === 'memorandum'
      ? 'MEMORÁNDUM'
      : com.tipo === 'circular'
      ? 'CIRCULAR'
      : 'COMUNICADO OFICIAL';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text(tituloDoc, pageW / 2, cursorY, { align: 'center' });
  cursorY += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(brandRgb[0], brandRgb[1], brandRgb[2]);
  doc.text(com.numero, pageW / 2, cursorY, { align: 'center' });
  cursorY += 8;

  // Bloque de metadatos (PARA / DE / ASUNTO / FECHA / C.C.)
  const ciudad = (com.ciudad || institucion.ciudad || 'Quito').trim();
  const fechaFormateada = `${ciudad}, ${formatFechaLargaEcuador(
    com.fecha ? new Date(`${com.fecha}T12:00:00`) : new Date()
  )}`;

  const metaRows: Array<{ label: string; value: string; sub?: string }> = [
    { label: 'FECHA:', value: fechaFormateada },
    {
      label: 'PARA:',
      value: com.destinatarioResumen,
      sub: com.destinatarioCargo ? com.destinatarioCargo : undefined,
    },
    {
      label: 'DE:',
      value: com.remitenteNombre,
      sub: com.remitenteCargo,
    },
    { label: 'ASUNTO:', value: com.asunto },
  ];

  if (com.conCopia?.trim()) {
    metaRows.push({ label: 'C.C.:', value: com.conCopia.trim() });
  }

  const labelW = 24;
  const valW = contentW - labelW - 4;

  // Draw subtle top/bottom border around metadata block
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(marginX, cursorY, pageW - marginX, cursorY);
  cursorY += 5;

  metaRows.forEach((row) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const valLines = doc.splitTextToSize(row.value || '—', valW) as string[];
    const needed = valLines.length * 4.5 + (row.sub ? 4.2 : 0) + 2;
    cursorY = ensureSpace(needed, cursorY);

    doc.text(row.label, marginX, cursorY);

    doc.setFont('helvetica', row.label === 'ASUNTO:' ? 'bold' : 'normal');
    doc.setTextColor(15, 23, 42);
    valLines.forEach((ln, i) => {
      doc.text(ln, marginX + labelW, cursorY + i * 4.5);
    });
    cursorY += valLines.length * 4.5;

    if (row.sub) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.8);
      doc.setTextColor(71, 85, 105);
      doc.text(row.sub, marginX + labelW, cursorY);
      cursorY += 4.3;
    }

    cursorY += 1.8;
  });

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(marginX, cursorY, pageW - marginX, cursorY);
  cursorY += 8;

  // Cuerpo del documento por párrafos
  const paragraphs = (com.cuerpo || '')
    .split(/\r?\n/)
    .map((p) => p.trimEnd());

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(30, 41, 59);

  paragraphs.forEach((para) => {
    if (para === '') {
      cursorY += 3.5;
      return;
    }
    const lines = doc.splitTextToSize(para, contentW) as string[];
    lines.forEach((line) => {
      cursorY = ensureSpace(5.2, cursorY);
      doc.text(line, marginX, cursorY);
      cursorY += 5.0;
    });
    cursorY += 2.2;
  });

  // Despedida y Firmas
  const signBlockHeight = 42;
  cursorY = ensureSpace(signBlockHeight, cursorY + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(30, 41, 59);
  doc.text(com.despedida || 'Atentamente,', marginX, cursorY);
  cursorY += 20;

  if (com.incluirVistoBuenoRector) {
    const colW = 72;
    const leftCenter = marginX + colW / 2;
    const rightCenter = pageW - marginX - colW / 2;

    doc.setDrawColor(51, 65, 85);
    doc.setLineWidth(0.35);
    doc.line(leftCenter - 32, cursorY, leftCenter + 32, cursorY);
    doc.line(rightCenter - 32, cursorY, rightCenter + 32, cursorY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(com.remitenteNombre.toUpperCase(), leftCenter, cursorY + 4.5, {
      align: 'center',
      maxWidth: colW,
    });
    doc.text(
      (institucion.nombreRector || 'RECTOR/A').toUpperCase(),
      rightCenter,
      cursorY + 4.5,
      { align: 'center', maxWidth: colW }
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(71, 85, 105);
    doc.text(com.remitenteCargo, leftCenter, cursorY + 9.2, {
      align: 'center',
      maxWidth: colW,
    });
    doc.text('Visto Bueno · Rectorado', rightCenter, cursorY + 9.2, {
      align: 'center',
      maxWidth: colW,
    });
  } else {
    const centerX = pageW / 2;
    doc.setDrawColor(51, 65, 85);
    doc.setLineWidth(0.35);
    doc.line(centerX - 38, cursorY, centerX + 38, cursorY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(com.remitenteNombre.toUpperCase(), centerX, cursorY + 4.6, {
      align: 'center',
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(com.remitenteCargo, centerX, cursorY + 9.2, { align: 'center' });
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    drawInstitutionalPdfHeaderAndFooter({
      doc,
      institucion,
      leftLogo,
      rightLogo,
      pageNum: p,
      totalPages,
      footerLeftText: `${com.numero} · ${institucion.nombre}`,
    });
  }

  const filename = buildComunicadoFilename(com);
  await saveOrShareBlob(doc.output('blob'), filename, `${tituloDoc} ${com.numero}`);
  return filename;
}
