import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ActaDocumentoItem,
  ActaEntregaRecepcion,
  Docente,
  InstitucionConfig,
} from '../types';
import { formatFechaEcuador, getTodayISO } from './dateUtils';
import { saveOrShareBlob } from './exportUtils';
import {
  drawInstitutionalPdfHeaderAndFooter,
  hexToRgb,
  loadInstitutionalLogos,
  sanitizeSegment,
} from './reportExport';

type DocWithAutoTable = jsPDF & { lastAutoTable?: { finalY?: number } };

const MESES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const DIAS_EN_LETRAS: Record<number, string> = {
  1: 'uno',
  2: 'dos',
  3: 'tres',
  4: 'cuatro',
  5: 'cinco',
  6: 'seis',
  7: 'siete',
  8: 'ocho',
  9: 'nueve',
  10: 'diez',
  11: 'once',
  12: 'doce',
  13: 'trece',
  14: 'catorce',
  15: 'quince',
  16: 'dieciséis',
  17: 'diecisiete',
  18: 'dieciocho',
  19: 'diecinueve',
  20: 'veinte',
  21: 'veintiuno',
  22: 'veintidós',
  23: 'veintitrés',
  24: 'veinticuatro',
  25: 'veinticinco',
  26: 'veintiséis',
  27: 'veintisiete',
  28: 'veintiocho',
  29: 'veintinueve',
  30: 'treinta',
  31: 'treinta y uno',
};

function parseFechaActaParts(isoDate: string): {
  diaLetras: string;
  mes: string;
  anio: string;
} {
  const clean = (isoDate || getTodayISO()).slice(0, 10);
  const parts = clean.split('-').map(Number);
  const year = parts[0] || new Date().getFullYear();
  const month = parts[1] || new Date().getMonth() + 1;
  const day = parts[2] || new Date().getDate();

  return {
    diaLetras: DIAS_EN_LETRAS[day] || String(day),
    mes: MESES_ES[month - 1] || 'enero',
    anio: String(year),
  };
}

export function buildActaFilename(acta: Pick<ActaEntregaRecepcion, 'numero' | 'evaluacionNombre' | 'fecha'>): string {
  const rawNum = acta.numero.replace(/^ACTA\s*N°?\s*/i, '').trim() || acta.numero;
  const numSeg = sanitizeSegment(rawNum);
  const evalSeg = sanitizeSegment(acta.evaluacionNombre);
  const fechaSeg = sanitizeSegment(acta.fecha || getTodayISO());
  return `Acta_${numSeg}_${evalSeg}_${fechaSeg}.pdf`;
}

export function buildHojaFirmasFilename(evaluacionNombre: string): string {
  const evalSeg = sanitizeSegment(evaluacionNombre);
  return `HojaFirmas_${evalSeg}_${getTodayISO()}.pdf`;
}

export async function generateActaEntregaPdf(
  institucion: InstitucionConfig,
  acta: ActaEntregaRecepcion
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
  const repeatingTopMargin = 43;
  const bottomLimit = pageH - 18;
  const brandRgb = hexToRgb(institucion.colorPrimario || '#1e3a8a');

  const { leftLogo, rightLogo } = await loadInstitutionalLogos(institucion);

  const ensureSpace = (neededH: number, currentY: number): number => {
    if (currentY + neededH > bottomLimit) {
      doc.addPage();
      return repeatingTopMargin;
    }
    return currentY;
  };

  const drawWrappedParagraph = (
    text: string,
    startY: number,
    options?: {
      x?: number;
      maxW?: number;
      fontSize?: number;
      lineHeight?: number;
      fontStyle?: 'normal' | 'bold' | 'italic';
      color?: [number, number, number];
    }
  ): number => {
    const x = options?.x ?? marginX;
    const maxW = options?.maxW ?? contentW;
    const fontSize = options?.fontSize ?? 9.5;
    const lineHeight = options?.lineHeight ?? 4.6;
    const fontStyle = options?.fontStyle ?? 'normal';
    const color = options?.color ?? [30, 41, 59];

    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);

    const lines = doc.splitTextToSize(text, maxW) as string[];
    let y = startY;
    lines.forEach((line) => {
      y = ensureSpace(lineHeight, y);
      doc.text(line, x, y);
      y += lineHeight;
    });
    return y;
  };

  // --- PÁGINA 1: CUERPO DEL ACTA ---
  let cursorY = 45;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('ACTA DE ENTREGA-RECEPCIÓN DE EVALUACIONES', pageW / 2, cursorY, {
    align: 'center',
  });
  cursorY += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(brandRgb[0], brandRgb[1], brandRgb[2]);
  doc.text(acta.numero, pageW / 2, cursorY, { align: 'center' });
  cursorY += 7.5;

  const ciudad = institucion.ciudad?.trim() || 'Quito';
  const { diaLetras, mes, anio } = parseFechaActaParts(acta.fecha);
  const instNombre = (institucion.nombre || 'INSTITUCIÓN EDUCATIVA').toUpperCase();
  const amie = institucion.codigoAmie || '—';
  const cursoRecibe = acta.recibe.cursoParalelo?.trim() || 'curso correspondiente';

  const introTexto =
    `En la ciudad de ${ciudad}, a los ${diaLetras} días del mes de ${mes} de ${anio}, en las instalaciones de ${instNombre}, con código AMIE ${amie}, comparecen por una parte ${acta.entrega.nombre}, en calidad de ${acta.entrega.cargo}, quien ENTREGA; y por otra parte ${acta.recibe.nombres}, con cédula de ciudadanía N° ${acta.recibe.cedula}, en calidad de ${acta.recibe.calidad} del ${cursoRecibe}, quien RECIBE, con el fin de dejar constancia de la entrega-recepción de las evaluaciones correspondientes a ${acta.evaluacionNombre}, detalladas en el Anexo 1 de la presente acta, con el único propósito de que los padres de familia y/o representantes legales obtengan copias de las mismas.`;

  cursorY = drawWrappedParagraph(introTexto, cursorY, {
    fontSize: 9.5,
    lineHeight: 4.5,
  });
  cursorY += 3.5;

  // CLÁUSULA DE RESPONSABILIDAD
  cursorY = ensureSpace(16, cursorY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('CLÁUSULA DE RESPONSABILIDAD', marginX, cursorY);
  cursorY += 5;

  cursorY = drawWrappedParagraph(
    'Quien recibe declara haber recibido los documentos detallados en el Anexo 1 en el estado y cantidad que ahí se indican, y se compromete expresamente a:',
    cursorY,
    { fontSize: 9.2, lineHeight: 4.4 }
  );
  cursorY += 1.5;

  const plazoTexto = acta.plazoDevolucion?.trim()
    ? `en el plazo de: ${formatFechaEcuador(acta.plazoDevolucion)}`
    : 'dentro de un plazo máximo de 48 horas';

  const clausulas = [
    'a) Responsabilizarse del buen cuidado y la integridad física de los documentos recibidos, evitando su pérdida, deterioro, alteración, mutilación o enmendadura.',
    'b) Utilizar los documentos única y exclusivamente para obtener copias, sin modificarlos ni sustituirlos.',
    `c) Mantener el respaldo de los documentos y devolverlos completos a la Coordinación Pedagógica ${plazoTexto}, en las mismas condiciones en que fueron entregados.`,
    'd) Guardar la confidencialidad de la información contenida en los documentos, en especial los datos personales y las calificaciones de los estudiantes, absteniéndose de difundirlos, publicarlos o compartirlos por cualquier medio, incluidos redes sociales y aplicaciones de mensajería, de conformidad con la Ley Orgánica de Protección de Datos Personales.',
    'e) Asumir la responsabilidad por cualquier pérdida, daño, uso indebido o divulgación no autorizada de los documentos mientras permanezcan bajo su custodia.',
  ];

  clausulas.forEach((cl) => {
    cursorY = drawWrappedParagraph(cl, cursorY, {
      x: marginX + 4,
      maxW: contentW - 4,
      fontSize: 9,
      lineHeight: 4.3,
    });
    cursorY += 1;
  });

  cursorY += 1;
  cursorY = drawWrappedParagraph(
    'La institución educativa queda eximida de responsabilidad por el uso que se haga de los documentos durante el tiempo en que se encuentren bajo custodia de quien recibe.',
    cursorY,
    { fontSize: 9.2, lineHeight: 4.4, fontStyle: 'bold' }
  );
  cursorY += 3;

  if (acta.observaciones?.trim()) {
    cursorY = drawWrappedParagraph(
      `Observaciones: ${acta.observaciones.trim()}`,
      cursorY,
      { fontSize: 9, lineHeight: 4.3, color: [51, 65, 85] }
    );
    cursorY += 2.5;
  }

  cursorY = drawWrappedParagraph(
    'Para constancia de lo actuado, las partes firman la presente acta en dos ejemplares de igual tenor y valor.',
    cursorY,
    { fontSize: 9.5, lineHeight: 4.5 }
  );

  // Bloque de firmas (2 columnas + Visto Bueno Rector)
  cursorY = ensureSpace(64, cursorY + 12);

  const leftSigX = marginX + contentW * 0.25;
  const rightSigX = marginX + contentW * 0.75;
  const lineHalf = 34;

  const drawActaSignColumn = (
    cx: number,
    y: number,
    headerLabel: string,
    nombre: string,
    rolLine: string,
    ci?: string
  ) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(headerLabel, cx, y - 11, { align: 'center' });

    doc.setDrawColor(51, 65, 85);
    doc.setLineWidth(0.35);
    doc.line(cx - lineHalf, y, cx + lineHalf, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    const nameLines = doc.splitTextToSize(nombre.toUpperCase(), lineHalf * 2 + 8) as string[];
    let ny = y + 4.2;
    nameLines.slice(0, 2).forEach((ln) => {
      doc.text(ln, cx, ny, { align: 'center' });
      ny += 3.6;
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const rolLines = doc.splitTextToSize(rolLine, lineHalf * 2 + 10) as string[];
    rolLines.slice(0, 2).forEach((ln) => {
      doc.text(ln, cx, ny, { align: 'center' });
      ny += 3.5;
    });

    doc.text(`C.I.: ${ci?.trim() ? ci.trim() : '____________________'}`, cx, ny, {
      align: 'center',
    });
  };

  const twoColY = cursorY + 10;
  drawActaSignColumn(
    leftSigX,
    twoColY,
    'ENTREGA',
    acta.entrega.nombre || 'Coordinador/a Pedagógico/a',
    acta.entrega.cargo || 'Coordinación Pedagógica',
    acta.entrega.cedula
  );
  drawActaSignColumn(
    rightSigX,
    twoColY,
    'RECIBE',
    acta.recibe.nombres,
    `${acta.recibe.calidad}${acta.recibe.cursoParalelo ? ` · ${acta.recibe.cursoParalelo}` : ''}`,
    acta.recibe.cedula
  );

  // VISTO BUENO - RECTOR(A) centrado debajo
  const rectorY = twoColY + 34;
  const centerX = pageW / 2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('VISTO BUENO – RECTOR(A)', centerX, rectorY - 11, { align: 'center' });

  doc.setDrawColor(51, 65, 85);
  doc.setLineWidth(0.35);
  doc.line(centerX - lineHalf, rectorY, centerX + lineHalf, rectorY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    (institucion.nombreRector || 'RECTOR(A) DE LA INSTITUCIÓN').toUpperCase(),
    centerX,
    rectorY + 4.2,
    { align: 'center' }
  );

  // --- ANEXO 1 EN PÁGINA NUEVA ---
  doc.addPage();
  cursorY = repeatingTopMargin + 2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('ANEXO 1 – DETALLE DE EVALUACIONES ENTREGADAS', pageW / 2, cursorY, {
    align: 'center',
  });
  cursorY += 4.8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${acta.numero} · Evaluación: ${acta.evaluacionNombre} · Fecha: ${formatFechaEcuador(acta.fecha)}`,
    pageW / 2,
    cursorY,
    { align: 'center' }
  );
  cursorY += 6;

  // Agrupar documentos por área
  const grouped = new Map<
    string,
    { areaNombre: string; jefeAreaNombre: string; items: ActaDocumentoItem[] }
  >();
  acta.documentos.forEach((item) => {
    const key = item.areaId || item.areaNombre;
    const existing = grouped.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      grouped.set(key, {
        areaNombre: item.areaNombre,
        jefeAreaNombre: item.jefeAreaNombre || 'Sin designar',
        items: [item],
      });
    }
  });

  const areaGroups = Array.from(grouped.values()).sort((a, b) =>
    a.areaNombre.localeCompare(b.areaNombre, 'es')
  );

  const anexoHead = [
    [
      'N°',
      'Docente',
      'Área',
      'Evaluación',
      'Curso/Paralelo',
      'Fecha de entrega del docente',
      'N° de fojas',
      'Observación',
    ],
  ];

  areaGroups.forEach((group) => {
    cursorY = ensureSpace(28, cursorY);

    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(marginX, cursorY, contentW, 8.5, 1.2, 1.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Área: ${group.areaNombre} – Jefe de Área: ${group.jefeAreaNombre}`,
      marginX + 3,
      cursorY + 5.6
    );
    cursorY += 10;

    autoTable(doc, {
      theme: 'grid',
      startY: cursorY,
      margin: { top: repeatingTopMargin, left: marginX, right: marginX, bottom: 18 },
      head: anexoHead,
      body: group.items.map((it, idx) => [
        String(idx + 1),
        `${it.docenteTitulo ? it.docenteTitulo + ' ' : ''}${it.docenteNombre}`,
        it.areaNombre,
        it.evaluacionNombre,
        it.cursoParalelo || '—',
        it.fechaEntregaDocente ? formatFechaEcuador(it.fechaEntregaDocente) : '—',
        '', // Columna vacía para llenar a mano
        it.observacion || '—',
      ]),
      styles: {
        font: 'helvetica',
        fontSize: 7.4,
        cellPadding: 1.8,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: brandRgb,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.4,
        halign: 'center',
        valign: 'middle',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        1: { cellWidth: 38 },
        2: { cellWidth: 24 },
        3: { cellWidth: 26 },
        4: { cellWidth: 24 },
        5: { cellWidth: 21, halign: 'center' },
        6: { cellWidth: 14, halign: 'center' },
        7: { cellWidth: 24 },
      },
    });

    cursorY = ((doc as DocWithAutoTable).lastAutoTable?.finalY || cursorY + 20) + 5;
  });

  // Totales del anexo
  const uniqueDocentes = new Set(acta.documentos.map((d) => d.docenteId)).size;
  cursorY = ensureSpace(38, cursorY + 2);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, cursorY, contentW, 12, 1.2, 1.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text(`Total de docentes: ${uniqueDocentes}`, marginX + 6, cursorY + 7.4);
  doc.text(
    `Total de documentos anexos: ${acta.documentos.length}`,
    pageW - marginX - 6,
    cursorY + 7.4,
    { align: 'right' }
  );
  cursorY += 18;

  // Firmas cortas al final del anexo
  cursorY = ensureSpace(28, cursorY);
  const shortSigY = cursorY + 10;
  doc.setDrawColor(51, 65, 85);
  doc.setLineWidth(0.35);
  doc.line(leftSigX - 30, shortSigY, leftSigX + 30, shortSigY);
  doc.line(rightSigX - 30, shortSigY, rightSigX + 30, shortSigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('ENTREGA', leftSigX, shortSigY + 4, { align: 'center' });
  doc.text('RECIBE', rightSigX, shortSigY + 4, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(acta.entrega.nombre, leftSigX, shortSigY + 7.8, { align: 'center' });
  doc.text(acta.recibe.nombres, rightSigX, shortSigY + 7.8, { align: 'center' });

  // Encabezado y pie en todas las páginas
  const shortActaNum = acta.numero.split('-')[0]?.trim() || acta.numero;
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    drawInstitutionalPdfHeaderAndFooter({
      doc,
      institucion,
      leftLogo,
      rightLogo,
      pageNum: p,
      totalPages,
      footerLeftText: shortActaNum,
    });
  }

  const filename = buildActaFilename(acta);
  await saveOrShareBlob(doc.output('blob'), filename, acta.numero);
  return filename;
}

export interface HojaFirmasAreaItem {
  areaId: string;
  areaNombre: string;
  jefeAreaNombre?: string;
  docentes: Docente[];
}

export interface HojaFirmasPayload {
  evaluacionNombre: string;
  evaluacionTipo?: string;
  areas: HojaFirmasAreaItem[];
  unaPaginaPorArea: boolean;
  incluirRecibidoCoordinacion: boolean;
}

export async function generateHojaFirmasPdf(
  institucion: InstitucionConfig,
  payload: HojaFirmasPayload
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
  const repeatingTopMargin = 43;
  const bottomLimit = pageH - 16;
  const brandRgb = hexToRgb(institucion.colorPrimario || '#1e3a8a');

  const { leftLogo, rightLogo } = await loadInstitutionalLogos(institucion);

  const drawDocumentTitle = (startY: number): number => {
    let y = startY;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('HOJA DE REGISTRO DE RECEPCIÓN DE EVALUACIONES', pageW / 2, y, {
      align: 'center',
    });
    y += 5;

    const evalDesc = payload.evaluacionTipo
      ? `${payload.evaluacionNombre} (${payload.evaluacionTipo})`
      : payload.evaluacionNombre;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(51, 65, 85);
    const subText = `Evaluación: ${evalDesc}  ·  Año Lectivo: ${institucion.anioLectivo || '—'}  ·  Fecha: ____/____/______`;
    const subLines = doc.splitTextToSize(subText, contentW) as string[];
    subLines.forEach((ln) => {
      doc.text(ln, pageW / 2, y, { align: 'center' });
      y += 4.2;
    });
    return y + 3;
  };

  let cursorY = repeatingTopMargin + 2;
  if (!payload.unaPaginaPorArea) {
    cursorY = drawDocumentTitle(cursorY);
  }

  payload.areas.forEach((area, areaIdx) => {
    const docentesCount = Math.max(1, area.docentes.length);
    // Estimar altura del bloque completo para no partirlo entre páginas
    const signAreaH = payload.incluirRecibidoCoordinacion ? 42 : 24;
    const estimatedBlockH = 14 + 7 + docentesCount * 6.4 + signAreaH + 6;

    if (payload.unaPaginaPorArea) {
      if (areaIdx > 0) {
        doc.addPage();
      }
      cursorY = drawDocumentTitle(repeatingTopMargin + 2);
    } else if (cursorY > repeatingTopMargin + 15 && cursorY + estimatedBlockH > bottomLimit) {
      doc.addPage();
      cursorY = repeatingTopMargin + 2;
    }

    // Encabezado del bloque de área
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(148, 163, 184);
    doc.roundedRect(marginX, cursorY, contentW, 13, 1.2, 1.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(`ÁREA: ${area.areaNombre.toUpperCase()}`, marginX + 3, cursorY + 5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(51, 65, 85);
    const jefeLabel = area.jefeAreaNombre?.trim()
      ? area.jefeAreaNombre.trim()
      : '____________________';
    doc.text(`JEFE DE ÁREA: ${jefeLabel}`, marginX + 3, cursorY + 10.2);

    cursorY += 15;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    doc.text('Docentes del área', marginX, cursorY);
    cursorY += 2;

    // Tabla SIN columna de firma para los docentes
    autoTable(doc, {
      theme: 'grid',
      startY: cursorY,
      margin: { top: repeatingTopMargin, left: marginX, right: marginX, bottom: 16 },
      head: [['N°', 'Nombre del docente']],
      body:
        area.docentes.length > 0
          ? area.docentes.map((d, idx) => [
              String(idx + 1),
              `${d.titulo ? d.titulo + ' ' : ''}${d.apellidosNombres}`,
            ])
          : [['—', 'Sin docentes registrados en esta área.']],
      styles: {
        font: 'helvetica',
        fontSize: 8.3,
        cellPadding: 1.8,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: brandRgb,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.2,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 14, halign: 'center' },
        1: { cellWidth: 166 },
      },
    });

    cursorY = ((doc as DocWithAutoTable).lastAutoTable?.finalY || cursorY + 14) + 12;

    // Firma única al pie del bloque: Jefe de Área + fecha/hora (+ opcional Coordinación)
    if (cursorY + signAreaH > bottomLimit) {
      doc.addPage();
      cursorY = repeatingTopMargin + 12;
    }

    const jefeSignX = payload.incluirRecibidoCoordinacion
      ? marginX + contentW * 0.27
      : pageW / 2;
    const coordSignX = marginX + contentW * 0.74;
    const lineHalf = 36;

    doc.setDrawColor(51, 65, 85);
    doc.setLineWidth(0.35);
    doc.line(jefeSignX - lineHalf, cursorY, jefeSignX + lineHalf, cursorY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(
      area.jefeAreaNombre?.trim()
        ? area.jefeAreaNombre.trim().toUpperCase()
        : '____________________________',
      jefeSignX,
      cursorY + 4,
      { align: 'center' }
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(71, 85, 105);
    doc.text('JEFE DE ÁREA – ENTREGADO', jefeSignX, cursorY + 7.8, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.text(
      'Fecha: ____/____/______    Hora: ____:____',
      jefeSignX,
      cursorY + 12,
      { align: 'center' }
    );

    if (payload.incluirRecibidoCoordinacion) {
      doc.setDrawColor(51, 65, 85);
      doc.setLineWidth(0.35);
      doc.line(coordSignX - lineHalf, cursorY, coordSignX + lineHalf, cursorY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(15, 23, 42);
      doc.text('RECIBIDO: Coordinación Pedagógica', coordSignX, cursorY + 4, {
        align: 'center',
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(71, 85, 105);
      doc.text(
        institucion.nombreCoordinador || 'Coordinador/a Pedagógico/a',
        coordSignX,
        cursorY + 7.8,
        { align: 'center' }
      );
      doc.text(
        'Fecha: ____/____/______    Hora: ____:____',
        coordSignX,
        cursorY + 12,
        { align: 'center' }
      );
    }

    cursorY += 22;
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

  const filename = buildHojaFirmasFilename(payload.evaluacionNombre);
  await saveOrShareBlob(doc.output('blob'), filename, 'Hoja de firmas');
  return filename;
}

export interface HojaFirmasGestionPayload {
  mesNombre: string;
  jornada: string;
  docentes: Docente[];
}

export function buildHojaFirmasGestionFilename(mesNombre: string): string {
  const mesSeg = sanitizeSegment(mesNombre);
  return `HojaFirmas_GestionParticipativa_${mesSeg}.pdf`;
}

export async function generateHojaFirmasGestionPdf(
  institucion: InstitucionConfig,
  payload: HojaFirmasGestionPayload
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
  const repeatingTopMargin = 43;
  const bottomLimit = pageH - 16;
  const brandRgb = hexToRgb(institucion.colorPrimario || '#1e3a8a');

  const { leftLogo, rightLogo } = await loadInstitutionalLogos(institucion);

  let cursorY = repeatingTopMargin + 2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('HOJA DE REGISTRO DE ENTREGA – GESTIÓN PARTICIPATIVA', pageW / 2, cursorY, {
    align: 'center',
  });
  cursorY += 5.2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(51, 65, 85);
  const subParts = [`Mes: ${payload.mesNombre}`];
  if (payload.jornada && payload.jornada !== 'Todas') {
    subParts.push(`Jornada: ${payload.jornada}`);
  }
  subParts.push(`Año Lectivo: ${institucion.anioLectivo || '—'}`);
  doc.text(subParts.join('  ·  '), pageW / 2, cursorY, { align: 'center' });
  cursorY += 6;

  autoTable(doc, {
    theme: 'grid',
    startY: cursorY,
    margin: { top: repeatingTopMargin, left: marginX, right: marginX, bottom: 16 },
    head: [
      [
        'N°',
        'Apellidos y nombres',
        'Fecha de entrega',
        'Hora',
        'Firma del docente',
        'Observación',
      ],
    ],
    body:
      payload.docentes.length > 0
        ? payload.docentes.map((d, idx) => [
            String(idx + 1),
            `${d.titulo ? d.titulo + ' ' : ''}${d.apellidosNombres}`,
            '',
            '',
            '',
            '',
          ])
        : [['—', 'No hay docentes activos para el filtro seleccionado.', '', '', '', '']],
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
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
      fontSize: 8,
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
      1: { cellWidth: 54 },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 16, halign: 'center' },
      4: { cellWidth: 46 },
      5: { cellWidth: 30 },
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
  doc.text('RECIBIDO POR:', centerX, signY, { align: 'center' });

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

  const filename = buildHojaFirmasGestionFilename(payload.mesNombre);
  await saveOrShareBlob(doc.output('blob'), filename, 'Hoja de firmas - Gestión Participativa');
  return filename;
}

export interface HojaFirmasPlanificacionItem {
  id: string;
  nombre: string;
  tipo: string;
  fechaLimite?: string;
}

export interface HojaFirmasPlanificacionesPayload {
  planificaciones: HojaFirmasPlanificacionItem[];
  jornada: string;
  docentes: Docente[];
}

export function buildHojaFirmasPlanificacionesFilename(nombreLabel: string): string {
  const nomSeg = sanitizeSegment(nombreLabel);
  return `HojaFirmas_Planificaciones_${nomSeg}_${getTodayISO()}.pdf`;
}

export async function generateHojaFirmasPlanificacionesPdf(
  institucion: InstitucionConfig,
  payload: HojaFirmasPlanificacionesPayload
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
  const repeatingTopMargin = 43;
  const bottomLimit = pageH - 16;
  const brandRgb = hexToRgb(institucion.colorPrimario || '#1e3a8a');

  const { leftLogo, rightLogo } = await loadInstitutionalLogos(institucion);

  payload.planificaciones.forEach((plan, planIdx) => {
    if (planIdx > 0) {
      doc.addPage();
    }

    let cursorY = repeatingTopMargin + 2;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('HOJA DE REGISTRO DE ENTREGA – PLANIFICACIONES', pageW / 2, cursorY, {
      align: 'center',
    });
    cursorY += 5.2;

    const fechaLimiteLabel = plan.fechaLimite
      ? formatFechaEcuador(plan.fechaLimite)
      : 'Sin fecha límite';
    const subParts = [
      `Planificación: ${plan.nombre} (${plan.tipo})`,
      `Fecha límite: ${fechaLimiteLabel}`,
    ];
    if (payload.jornada && payload.jornada !== 'Todas') {
      subParts.push(`Jornada: ${payload.jornada}`);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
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
          'Planificación entregada',
          'Fecha de entrega',
          'Firma del docente',
          'Observación',
        ],
      ],
      body:
        payload.docentes.length > 0
          ? payload.docentes.map((d, idx) => [
              String(idx + 1),
              `${d.titulo ? d.titulo + ' ' : ''}${d.apellidosNombres}`,
              '',
              '',
              '',
              '',
            ])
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
        1: { cellWidth: 50 },
        2: { cellWidth: 30 },
        3: { cellWidth: 22, halign: 'center' },
        4: { cellWidth: 42 },
        5: { cellWidth: 26 },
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
    doc.text('RECIBIDO POR:', centerX, signY, { align: 'center' });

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
    payload.planificaciones.length === 1
      ? payload.planificaciones[0].nombre
      : 'Varias';
  const filename = buildHojaFirmasPlanificacionesFilename(nombreLabel);
  await saveOrShareBlob(doc.output('blob'), filename, 'Hoja de firmas - Planificaciones');
  return filename;
}
