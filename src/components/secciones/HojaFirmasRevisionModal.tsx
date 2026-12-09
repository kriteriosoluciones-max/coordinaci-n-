import React, { useEffect, useMemo, useState } from 'react';
import { FileSignature, Loader2, X } from 'lucide-react';
import { AreaConocimiento, Docente, InstitucionConfig, RevisionDocItem } from '../../types';
import { generateHojaFirmasRevisionPdf } from '../../utils/comunicadosExport';
import { formatFechaEcuador } from '../../utils/dateUtils';

interface HojaFirmasRevisionModalProps {
  open: boolean;
  onClose: () => void;
  institucion: InstitucionConfig;
  docentes: Docente[];
  areasConocimiento: AreaConocimiento[];
  revisiones: RevisionDocItem[];
  defaultRevisionId?: string;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const HojaFirmasRevisionModal: React.FC<HojaFirmasRevisionModalProps> = ({
  open,
  onClose,
  institucion,
  docentes,
  areasConocimiento,
  revisiones,
  defaultRevisionId,
  onNotify,
}) => {
  const [mode, setMode] = useState<'single' | 'multiple'>('single');
  const [selectedRevId, setSelectedRevId] = useState(
    defaultRevisionId || revisiones[0]?.id || ''
  );
  const [selectedRevIds, setSelectedRevIds] = useState<string[]>([]);
  const [jornada, setJornada] = useState<'Todas' | 'Matutina' | 'Vespertina'>('Todas');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!open) return;
    const initialId =
      defaultRevisionId && revisiones.some((r) => r.id === defaultRevisionId)
        ? defaultRevisionId
        : revisiones[0]?.id || '';
    setMode('single');
    setSelectedRevId(initialId);
    setSelectedRevIds(revisiones.map((r) => r.id));
    setJornada('Todas');
  }, [open, defaultRevisionId, revisiones]);

  const areaMap = useMemo(
    () => new Map(areasConocimiento.map((a) => [a.id, a])),
    [areasConocimiento]
  );

  const getDocentesForRevision = (rev: RevisionDocItem): Docente[] => {
    const base =
      rev.alcance === 'area' && rev.areaId
        ? (() => {
            const area = areaMap.get(rev.areaId);
            if (!area) return [];
            const idSet = new Set(area.participantesIds);
            return docentes.filter(
              (d) => idSet.has(d.id) && !d.esAutoridad && d.estado === 'Activo'
            );
          })()
        : docentes.filter((d) => !d.esAutoridad && d.estado === 'Activo');

    return base
      .filter((d) => {
        if (jornada !== 'Todas' && d.jornada !== jornada && d.jornada !== 'Ambas') {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.apellidosNombres.localeCompare(b.apellidosNombres, 'es'));
  };

  const previewDocCount = useMemo(() => {
    const firstRev =
      revisiones.find((r) => r.id === selectedRevId) || revisiones[0];
    if (!firstRev) return 0;
    return getDocentesForRevision(firstRev).length;
  }, [revisiones, selectedRevId, docentes, areaMap, jornada]);

  if (!open) return null;

  const toggleRevId = (id: string) => {
    setSelectedRevIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating) return;

    const targetRevs =
      mode === 'single'
        ? revisiones.filter((r) => r.id === selectedRevId)
        : revisiones.filter((r) => selectedRevIds.includes(r.id));

    if (targetRevs.length === 0) {
      onNotify('Seleccione al menos un documento de revisión', 'error');
      return;
    }

    setGenerating(true);
    try {
      const filename = await generateHojaFirmasRevisionPdf(institucion, {
        revisiones: targetRevs.map((r) => ({
          id: r.id,
          nombre: r.nombre,
          tipo: r.tipo,
          alcance: r.alcance,
          areaNombre: r.areaId ? areaMap.get(r.areaId)?.nombre : undefined,
          fechaLimite: r.fechaLimite,
          docentes: getDocentesForRevision(r),
          entregas: r.entregas,
        })),
        jornada,
      });
      onNotify(`Hoja de revisión descargada (${filename})`);
      onClose();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'No se pudo generar la hoja de revisión',
        'error'
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg h-[100dvh] md:h-auto md:max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none md:rounded-xl shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0 pr-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Hoja de revisión y firmas
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              PDF imprimible para control físico de revisión de documentos
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-5 h-5 md:w-4 md:h-4" />
          </button>
        </div>

        <form
          onSubmit={handleGenerate}
          className="flex-1 overflow-y-auto overscroll-contain-y flex flex-col"
        >
          <div className="flex-1 p-4 sm:p-6 space-y-4">
            {revisiones.length === 0 ? (
              <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                No hay documentos de revisión registrados todavía. Cree al menos uno para generar su hoja de firmas.
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Selección de documentos de revisión
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <input
                        type="radio"
                        name="revFirmasMode"
                        checked={mode === 'single'}
                        onChange={() => setMode('single')}
                        className="accent-[var(--brand-primary)]"
                      />
                      <span className="text-slate-800 dark:text-slate-200 font-medium">
                        Un documento
                      </span>
                    </label>
                    <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <input
                        type="radio"
                        name="revFirmasMode"
                        checked={mode === 'multiple'}
                        onChange={() => setMode('multiple')}
                        className="accent-[var(--brand-primary)]"
                      />
                      <span className="text-slate-800 dark:text-slate-200 font-medium">
                        Varios documentos
                      </span>
                    </label>
                  </div>

                  {mode === 'single' ? (
                    <select
                      value={selectedRevId}
                      onChange={(e) => setSelectedRevId(e.target.value)}
                      className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      {revisiones.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nombre} ({r.tipo})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                      <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {selectedRevIds.length} de {revisiones.length} seleccionado(s)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedRevIds(
                              selectedRevIds.length === revisiones.length
                                ? []
                                : revisiones.map((r) => r.id)
                            )
                          }
                          className="font-medium text-[var(--brand-primary)] dark:text-sky-400 hover:underline"
                        >
                          {selectedRevIds.length === revisiones.length
                            ? 'Desmarcar todos'
                            : 'Marcar todos'}
                        </button>
                      </div>
                      <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                        {revisiones.map((rev) => {
                          const checked = selectedRevIds.includes(rev.id);
                          return (
                            <label
                              key={rev.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                            >
                              <span className="flex items-center gap-2 text-slate-800 dark:text-slate-200 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleRevId(rev.id)}
                                  className="w-4 h-4 rounded border-slate-300 shrink-0"
                                />
                                <span className="truncate font-medium">{rev.nombre}</span>
                              </span>
                              <span className="text-[11px] text-slate-400 shrink-0">
                                {rev.tipo}
                                {rev.fechaLimite
                                  ? ` · ${formatFechaEcuador(rev.fechaLimite)}`
                                  : ''}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Jornada
                  </label>
                  <select
                    value={jornada}
                    onChange={(e) =>
                      setJornada(e.target.value as 'Todas' | 'Matutina' | 'Vespertina')
                    }
                    className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Todas">Todas</option>
                    <option value="Matutina">Matutina</option>
                    <option value="Vespertina">Vespertina</option>
                  </select>
                </div>

                <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  {mode === 'single' ? (
                    <div className="flex items-center justify-between">
                      <span>Docentes incluidos (alfabético):</span>
                      <span className="font-semibold font-mono-tabular text-slate-900 dark:text-slate-100">
                        {previewDocCount}
                      </span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Se generará una hoja por cada documento seleccionado en el mismo PDF.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="sticky bottom-0 z-10 px-4 sm:px-6 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3">
            <button
              type="button"
              disabled={generating}
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2 min-h-[44px] md:min-h-0 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={generating || revisiones.length === 0}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[44px] md:min-h-0 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generando PDF...
                </>
              ) : (
                <>
                  <FileSignature className="w-4 h-4" />
                  Descargar PDF
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
