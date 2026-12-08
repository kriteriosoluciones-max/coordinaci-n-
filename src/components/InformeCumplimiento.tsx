import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileDown, FileSpreadsheet, Loader2, X } from 'lucide-react';
import { useAppStore } from '../hooks/useAppStore';
import { Docente, InstitucionConfig } from '../types';
import { formatFechaEcuador, formatFechaLargaEcuador } from '../utils/dateUtils';
import { generateInformeExcel, generateInformePdf } from '../utils/reportExport';
import { formatPct } from '../utils/statusStyles';

export interface InformeFila {
  numero: number;
  docente: Docente;
  entrego: boolean;
  estado: string;
  fechaEntrega: string;
  observacion: string;
}

export interface InformeAreaBloque {
  areaId: string;
  areaNombre: string;
  areaColor?: string;
  jefeAreaNombre?: string;
  filas: InformeFila[];
}

export interface InformeCumplimientoData {
  tituloSeccion: string;
  subtituloFiltro: string;
  seccionNombre?: string;
  periodoNombre?: string;
  filas: InformeFila[];
  jefeAreaNombre?: string;
  areasSecciones?: InformeAreaBloque[];
}

interface InformeCumplimientoSheetProps {
  institucion: InstitucionConfig;
  data: InformeCumplimientoData;
  onNotify?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const InformeCumplimientoSheet: React.FC<InformeCumplimientoSheetProps> = ({
  institucion,
  data,
  onNotify,
}) => {
  const [generatingType, setGeneratingType] = useState<'pdf' | 'excel' | null>(null);

  const isMultiArea = Array.isArray(data.areasSecciones);
  const allRows = isMultiArea
    ? (data.areasSecciones || []).flatMap((b) => b.filas)
    : data.filas;

  const totalEsperado = allRows.length;
  const totalEntregados = allRows.filter((f) => f.entrego).length;
  const pendientes = allRows.filter((f) => !f.entrego);
  const { pctLabel } = formatPct(totalEntregados, totalEsperado);
  const fechaHoyTexto = `${institucion.ciudad || 'Quito'}, ${formatFechaLargaEcuador()}`;
  const leftLogo = institucion.logoIzquierdo || institucion.logoBase64 || '';
  const rightLogo = institucion.logoDerecho || '';

  const handleDownloadPdf = async () => {
    if (generatingType) return;
    setGeneratingType('pdf');
    try {
      await new Promise((r) => setTimeout(r, 30));
      await generateInformePdf(institucion, data);
      onNotify?.('Informe descargado', 'success');
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'No se pudo generar el PDF.',
        'error'
      );
    } finally {
      setGeneratingType(null);
    }
  };

  const handleDownloadExcel = async () => {
    if (generatingType) return;
    setGeneratingType('excel');
    try {
      await new Promise((r) => setTimeout(r, 30));
      await generateInformeExcel(institucion, data);
      onNotify?.('Informe descargado', 'success');
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'No se pudo generar el Excel.',
        'error'
      );
    } finally {
      setGeneratingType(null);
    }
  };

  const uniqueJefesMultiArea = isMultiArea
    ? Array.from(
        new Map(
          (data.areasSecciones || [])
            .filter((b) => Boolean(b.jefeAreaNombre))
            .map((b) => [b.jefeAreaNombre!, b.areaNombre])
        ).entries()
      )
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {generatingType && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 mr-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Generando informe…
          </span>
        )}
        <button
          type="button"
          disabled={generatingType !== null}
          onClick={handleDownloadExcel}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {generatingType === 'excel' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
          ) : (
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          )}
          {generatingType === 'excel' ? 'Generando informe…' : 'Descargar Excel'}
        </button>
        <button
          type="button"
          disabled={generatingType !== null}
          onClick={handleDownloadPdf}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {generatingType === 'pdf' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <FileDown className="w-3.5 h-3.5" />
          )}
          {generatingType === 'pdf' ? 'Generando informe…' : 'Descargar PDF'}
        </button>
      </div>

      {/* Vista previa fiel al documento PDF A4 */}
      <div className="bg-white text-slate-900 border border-slate-200 rounded-xl p-6 sm:p-10 shadow-sm">
        {/* Encabezado 3 columnas */}
        <div
          className="grid grid-cols-[72px_1fr_72px] items-center gap-4 pb-4 border-b-2"
          style={{ borderColor: institucion.colorPrimario || '#1e3a8a' }}
        >
          <div className="flex items-center justify-start">
            {leftLogo ? (
              <img
                src={leftLogo}
                alt="Logo izquierdo"
                className="h-[70px] w-auto max-w-[72px] object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="h-[70px] w-[72px]" aria-hidden="true" />
            )}
          </div>

          <div className="text-center min-w-0">
            <h1 className="text-base sm:text-lg font-display font-bold uppercase tracking-tight text-slate-900">
              {institucion.nombre}
            </h1>
            <p className="text-xs text-slate-700 mt-0.5">
              Código AMIE:{' '}
              <span className="font-mono-tabular font-semibold">
                {institucion.codigoAmie || '—'}
              </span>
            </p>
            <p className="text-xs text-slate-700">
              Año Lectivo <span className="font-semibold">{institucion.anioLectivo || '—'}</span>
            </p>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-900 mt-0.5">
              COORDINACIÓN PEDAGÓGICA
            </p>
          </div>

          <div className="flex items-center justify-end">
            {rightLogo ? (
              <img
                src={rightLogo}
                alt="Logo derecho"
                className="h-[70px] w-auto max-w-[72px] object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="h-[70px] w-[72px]" aria-hidden="true" />
            )}
          </div>
        </div>

        <div className="my-5 text-center space-y-1">
          <h2 className="text-base font-display font-bold uppercase tracking-wide text-slate-900">
            INFORME DE CUMPLIMIENTO – {data.tituloSeccion.toUpperCase()}
          </h2>
          {data.subtituloFiltro && (
            <p className="text-xs text-slate-600">{data.subtituloFiltro}</p>
          )}
          <p className="text-xs text-slate-500">{fechaHoyTexto}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6 p-3 rounded-lg border border-slate-300 bg-slate-50 text-xs text-center">
          <div>
            <p className="text-slate-500">
              {isMultiArea ? 'Total docentes' : 'Total docentes'}
            </p>
            <p className="font-mono-tabular font-bold text-sm text-slate-900 mt-0.5">
              {totalEsperado}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Entregaron</p>
            <p className="font-mono-tabular font-bold text-sm text-emerald-700 mt-0.5">
              {totalEntregados}
            </p>
          </div>
          <div>
            <p className="text-slate-500">No entregaron</p>
            <p className="font-mono-tabular font-bold text-sm text-rose-700 mt-0.5">
              {pendientes.length}
            </p>
          </div>
          <div>
            <p className="text-slate-500">{isMultiArea ? '% General' : '% Cumplimiento'}</p>
            <p className="font-mono-tabular font-bold text-sm text-slate-900 mt-0.5">
              {pctLabel}
            </p>
          </div>
        </div>

        {/* Tablas por Área (Evaluación General) o Tabla Única */}
        {isMultiArea ? (
          <div className="space-y-6">
            {(data.areasSecciones || []).length === 0 ? (
              <div className="border border-slate-300 rounded-lg px-4 py-8 text-center text-xs text-slate-500">
                No hay áreas o registros para mostrar con los filtros actuales.
              </div>
            ) : (
              (data.areasSecciones || []).map((bloque) => {
                const bTotal = bloque.filas.length;
                const bEntregados = bloque.filas.filter((f) => f.entrego).length;
                const bPendientes = bTotal - bEntregados;
                const bPct = formatPct(bEntregados, bTotal).pctLabel;

                return (
                  <div
                    key={bloque.areaId}
                    className="border border-slate-300 rounded-lg overflow-hidden"
                  >
                    <div className="bg-slate-100 px-3.5 py-2.5 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900 uppercase">
                          {bloque.areaNombre}
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          Jefe de Área:{' '}
                          <span className="font-semibold text-slate-800">
                            {bloque.jefeAreaNombre || 'Sin designar'}
                          </span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-slate-700">
                        <span>
                          Participantes: <strong>{bTotal}</strong>
                        </span>
                        <span>
                          Entregaron: <strong className="text-emerald-700">{bEntregados}</strong>
                        </span>
                        <span>
                          Pendientes: <strong className="text-rose-700">{bPendientes}</strong>
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-300 font-bold text-slate-900">
                          {bPct}
                        </span>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr
                            className="text-white"
                            style={{ backgroundColor: institucion.colorPrimario || '#1e3a8a' }}
                          >
                            <th className="px-2.5 py-2 w-10 text-center">N°</th>
                            <th className="px-2.5 py-2 min-w-[200px]">Docente</th>
                            <th className="px-2.5 py-2 w-20 text-center">Entregó</th>
                            <th className="px-2.5 py-2 w-32">Estado</th>
                            <th className="px-2.5 py-2 w-24 text-center">Fecha</th>
                            <th className="px-2.5 py-2 min-w-[150px]">Observación</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bloque.filas.length === 0 ? (
                            <tr>
                              <td
                                colSpan={6}
                                className="px-4 py-5 text-center text-slate-500"
                              >
                                Sin participantes registrados en esta área.
                              </td>
                            </tr>
                          ) : (
                            bloque.filas.map((f, idx) => (
                              <tr
                                key={`${bloque.areaId}-${f.docente.id}`}
                                className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                              >
                                <td className="border-t border-slate-200 px-2 py-1.5 text-center font-mono-tabular">
                                  {f.numero}
                                </td>
                                <td className="border-t border-slate-200 px-2.5 py-1.5 font-medium text-slate-900">
                                  {f.docente.titulo ? `${f.docente.titulo} ` : ''}
                                  {f.docente.apellidosNombres}
                                </td>
                                <td className="border-t border-slate-200 px-2 py-1.5 text-center font-semibold">
                                  {f.entrego ? 'Sí' : 'No'}
                                </td>
                                <td className="border-t border-slate-200 px-2.5 py-1.5">
                                  {f.estado || (f.entrego ? 'Entregado' : 'Pendiente')}
                                </td>
                                <td className="border-t border-slate-200 px-2 py-1.5 text-center font-mono-tabular">
                                  {f.fechaEntrega ? formatFechaEcuador(f.fechaEntrega) : '—'}
                                </td>
                                <td className="border-t border-slate-200 px-2.5 py-1.5 text-slate-700">
                                  {f.observacion || '—'}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr
                  className="text-white"
                  style={{ backgroundColor: institucion.colorPrimario || '#1e3a8a' }}
                >
                  <th className="px-2.5 py-2 w-10 text-center">N°</th>
                  <th className="px-2.5 py-2 min-w-[200px]">Docente</th>
                  <th className="px-2.5 py-2 w-24 text-center">Entregó</th>
                  <th className="px-2.5 py-2 w-32">Estado</th>
                  <th className="px-2.5 py-2 w-24 text-center">Fecha</th>
                  <th className="px-2.5 py-2 min-w-[160px]">Observación</th>
                </tr>
              </thead>
              <tbody>
                {data.filas.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No hay docentes o registros para mostrar en este informe.
                    </td>
                  </tr>
                ) : (
                  data.filas.map((f, idx) => (
                    <tr
                      key={f.docente.id}
                      className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                    >
                      <td className="border-t border-slate-200 px-2 py-1.5 text-center font-mono-tabular">
                        {f.numero}
                      </td>
                      <td className="border-t border-slate-200 px-2.5 py-1.5 font-medium text-slate-900">
                        {f.docente.titulo ? `${f.docente.titulo} ` : ''}
                        {f.docente.apellidosNombres}
                      </td>
                      <td className="border-t border-slate-200 px-2 py-1.5 text-center font-semibold">
                        {f.entrego ? 'Sí' : 'No'}
                      </td>
                      <td className="border-t border-slate-200 px-2.5 py-1.5">
                        {f.estado || (f.entrego ? 'Entregado' : 'Pendiente')}
                      </td>
                      <td className="border-t border-slate-200 px-2 py-1.5 text-center font-mono-tabular">
                        {f.fechaEntrega ? formatFechaEcuador(f.fechaEntrega) : '—'}
                      </td>
                      <td className="border-t border-slate-200 px-2.5 py-1.5 text-slate-700">
                        {f.observacion || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Nómina de docentes pendientes */}
        <div className="mt-6 p-4 rounded-lg border border-slate-300 bg-slate-50/70">
          <h3 className="text-xs font-bold uppercase text-slate-800 mb-2">
            Nómina de docentes pendientes ({pendientes.length})
          </h3>
          {pendientes.length === 0 ? (
            <p className="text-xs text-slate-600">
              No existen docentes pendientes de entrega.
            </p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs text-slate-700">
              {isMultiArea
                ? (data.areasSecciones || [])
                    .flatMap((b) =>
                      b.filas
                        .filter((f) => !f.entrego)
                        .map((f) => ({ f, areaNombre: b.areaNombre }))
                    )
                    .map((item, idx) => (
                      <li key={`${item.areaNombre}-${item.f.docente.id}`} className="truncate">
                        {idx + 1}. {item.f.docente.titulo ? `${item.f.docente.titulo} ` : ''}
                        {item.f.docente.apellidosNombres} ({item.areaNombre})
                      </li>
                    ))
                : pendientes.map((p, idx) => (
                    <li key={p.docente.id} className="truncate">
                      {idx + 1}. {p.docente.titulo ? `${p.docente.titulo} ` : ''}
                      {p.docente.apellidosNombres}
                    </li>
                  ))}
            </ul>
          )}
        </div>

        {/* Firmas */}
        <div
          className={`mt-14 pt-6 grid gap-10 text-center text-xs text-slate-800 ${
            data.jefeAreaNombre ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          <div className="flex flex-col items-center">
            <div className="w-56 border-t border-slate-800 pt-2">
              <p className="font-semibold uppercase">
                {institucion.nombreCoordinador || 'Coordinador/a Pedagógico/a'}
              </p>
              <p className="text-slate-600 mt-0.5">Coordinación Pedagógica</p>
            </div>
          </div>

          {data.jefeAreaNombre && (
            <div className="flex flex-col items-center">
              <div className="w-56 border-t border-slate-800 pt-2">
                <p className="font-semibold uppercase">{data.jefeAreaNombre}</p>
                <p className="text-slate-600 mt-0.5">Jefe de Área</p>
              </div>
            </div>
          )}

          <div className="flex flex-col items-center">
            <div className="w-56 border-t border-slate-800 pt-2">
              <p className="font-semibold uppercase">
                {institucion.nombreRector || 'Rector/a'}
              </p>
              <p className="text-slate-600 mt-0.5">Rectorado</p>
            </div>
          </div>
        </div>

        {isMultiArea && uniqueJefesMultiArea.length > 0 && (
          <div className="mt-10 pt-4 border-t border-slate-200">
            <p className="text-[11px] font-bold uppercase text-slate-600 text-center mb-8">
              Jefes de Área responsables
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-8 gap-y-10 text-center text-xs text-slate-800">
              {uniqueJefesMultiArea.map(([jefeNombre, areaNombre]) => (
                <div key={`${jefeNombre}-${areaNombre}`} className="flex flex-col items-center">
                  <div className="w-52 border-t border-slate-800 pt-2">
                    <p className="font-semibold uppercase">{jefeNombre}</p>
                    <p className="text-slate-600 mt-0.5 truncate max-w-[200px]">
                      Jefe de Área · {areaNombre}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface InformeCumplimientoModalProps {
  open: boolean;
  institucion: InstitucionConfig;
  data: InformeCumplimientoData | null;
  onClose: () => void;
  onNotify?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const InformeCumplimientoModal: React.FC<InformeCumplimientoModalProps> = ({
  open,
  institucion,
  data,
  onClose,
  onNotify,
}) => {
  const { state } = useAppStore();
  const [jornadaFiltro, setJornadaFiltro] = useState<string>('Todas');
  const [estadoFiltro, setEstadoFiltro] = useState<'todos' | 'entregados' | 'pendientes'>('todos');

  const filteredData = useMemo<InformeCumplimientoData | null>(() => {
    if (!data) return null;

    const filterRows = (rows: InformeFila[]): InformeFila[] => {
      const filtered = rows.filter((f) => {
        if (jornadaFiltro !== 'Todas' && f.docente.jornada !== jornadaFiltro) {
          return false;
        }
        if (estadoFiltro === 'entregados' && !f.entrego) return false;
        if (estadoFiltro === 'pendientes' && f.entrego) return false;
        return true;
      });
      return filtered.map((f, idx) => ({ ...f, numero: idx + 1 }));
    };

    const filterSuffixParts: string[] = [];
    if (jornadaFiltro !== 'Todas') filterSuffixParts.push(`Jornada: ${jornadaFiltro}`);
    if (estadoFiltro === 'entregados') filterSuffixParts.push('Solo entregados');
    if (estadoFiltro === 'pendientes') filterSuffixParts.push('Solo pendientes');
    const subtituloFiltro =
      filterSuffixParts.length > 0
        ? `${data.subtituloFiltro} · ${filterSuffixParts.join(' · ')}`
        : data.subtituloFiltro;

    if (Array.isArray(data.areasSecciones)) {
      return {
        ...data,
        subtituloFiltro,
        areasSecciones: data.areasSecciones.map((b) => ({
          ...b,
          filas: filterRows(b.filas),
        })),
      };
    }

    return {
      ...data,
      subtituloFiltro,
      filas: filterRows(data.filas),
    };
  }, [data, jornadaFiltro, estadoFiltro]);

  if (!open || !filteredData) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[1px] p-0 md:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-5xl h-[100dvh] md:h-auto md:max-h-[92vh] bg-slate-50 dark:bg-slate-900 rounded-none md:rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate pr-2">
            Informe de Cumplimiento — {filteredData.tituloSeccion}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Cerrar informe"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain-y">
          {/* Filtros del informe */}
          <div className="px-4 sm:px-6 pt-4">
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 md:flex md:flex-wrap md:items-end gap-3 md:gap-4">
              <div className="min-w-[160px]">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Jornada
                </label>
                <select
                  value={jornadaFiltro}
                  onChange={(e) => setJornadaFiltro(e.target.value)}
                  className="w-full px-2.5 py-2 md:py-1.5 text-base md:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="Todas">Todas</option>
                  {state.listas.jornadas.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-[160px]">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Estado de entrega
                </label>
                <select
                  value={estadoFiltro}
                  onChange={(e) =>
                    setEstadoFiltro(
                      e.target.value as 'todos' | 'entregados' | 'pendientes'
                    )
                  }
                  className="w-full px-2.5 py-2 md:py-1.5 text-base md:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="todos">Todos los docentes</option>
                  <option value="entregados">Solo entregados</option>
                  <option value="pendientes">Solo pendientes</option>
                </select>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            <InformeCumplimientoSheet
              institucion={institucion}
              data={filteredData}
              onNotify={onNotify}
            />
          </div>
        </div>

        <div className="md:hidden shrink-0 px-4 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
          >
            Cerrar informe
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
