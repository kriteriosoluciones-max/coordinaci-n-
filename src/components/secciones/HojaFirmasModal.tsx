import React, { useEffect, useMemo, useState } from 'react';
import { FileSignature, Loader2, X } from 'lucide-react';
import {
  AreaConocimiento,
  Docente,
  EvaluacionAreaItem,
  InstitucionConfig,
} from '../../types';
import { generateHojaFirmasPdf } from '../../utils/actasExport';
import { GeneralEvalGroupOption } from './ActaEntregaModal';

interface HojaFirmasModalProps {
  open: boolean;
  onClose: () => void;
  institucion: InstitucionConfig;
  docentes: Docente[];
  areasConocimiento: AreaConocimiento[];
  evaluacionesArea: EvaluacionAreaItem[];
  generalGroups: GeneralEvalGroupOption[];
  defaultTarget?: string; // "grupo:<id>" | "eval:<id>"
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const HojaFirmasModal: React.FC<HojaFirmasModalProps> = ({
  open,
  onClose,
  institucion,
  docentes,
  areasConocimiento,
  evaluacionesArea,
  generalGroups,
  defaultTarget,
  onNotify,
}) => {
  const areaMap = useMemo(
    () => new Map(areasConocimiento.map((a) => [a.id, a])),
    [areasConocimiento]
  );
  const docMap = useMemo(() => new Map(docentes.map((d) => [d.id, d])), [docentes]);

  const firstTarget = useMemo(() => {
    if (defaultTarget) return defaultTarget;
    if (generalGroups.length > 0) return `grupo:${generalGroups[0].grupoId}`;
    if (evaluacionesArea.length > 0) return `eval:${evaluacionesArea[0].id}`;
    return '';
  }, [defaultTarget, generalGroups, evaluacionesArea]);

  const [selectedTarget, setSelectedTarget] = useState(firstTarget);
  const [areaScope, setAreaScope] = useState<'all' | 'selected'>('all');
  const [selectedAreaIds, setSelectedAreaIds] = useState<string[]>([]);
  const [unaPaginaPorArea, setUnaPaginaPorArea] = useState(true);
  const [incluirRecibidoCoord, setIncluirRecibidoCoord] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedTarget(firstTarget);
    if (firstTarget.startsWith('eval:')) {
      const ev = evaluacionesArea.find((e) => e.id === firstTarget.slice(5));
      if (ev) {
        setAreaScope('selected');
        setSelectedAreaIds([ev.areaId]);
      } else {
        setAreaScope('all');
        setSelectedAreaIds(areasConocimiento.map((a) => a.id));
      }
    } else if (firstTarget.startsWith('grupo:')) {
      const grp = generalGroups.find((g) => g.grupoId === firstTarget.slice(6));
      const grpAreaIds = grp ? grp.items.map((it) => it.areaId) : [];
      if (grp && grpAreaIds.length > 0 && grpAreaIds.length < areasConocimiento.length) {
        setAreaScope('selected');
        setSelectedAreaIds(grpAreaIds);
      } else {
        setAreaScope('all');
        setSelectedAreaIds(areasConocimiento.map((a) => a.id));
      }
    } else {
      setAreaScope('all');
      setSelectedAreaIds(areasConocimiento.map((a) => a.id));
    }
    setUnaPaginaPorArea(true);
    setIncluirRecibidoCoord(true);
  }, [open, firstTarget, areasConocimiento, evaluacionesArea, generalGroups]);

  const selectedEvalMeta = useMemo(() => {
    if (!selectedTarget) return null;
    if (selectedTarget.startsWith('grupo:')) {
      const grp = generalGroups.find((g) => g.grupoId === selectedTarget.slice(6));
      if (!grp) return null;
      return {
        nombre: grp.nombre,
        tipo: grp.tipo,
        areaIds: grp.items.map((it) => it.areaId),
      };
    }
    if (selectedTarget.startsWith('eval:')) {
      const ev = evaluacionesArea.find((e) => e.id === selectedTarget.slice(5));
      if (!ev) return null;
      return {
        nombre: ev.nombre,
        tipo: ev.tipo,
        areaIds: [ev.areaId],
      };
    }
    return null;
  }, [selectedTarget, generalGroups, evaluacionesArea]);

  if (!open) return null;

  const handleChangeTarget = (val: string) => {
    setSelectedTarget(val);
    if (val.startsWith('eval:')) {
      const ev = evaluacionesArea.find((e) => e.id === val.slice(5));
      if (ev) {
        setAreaScope('selected');
        setSelectedAreaIds([ev.areaId]);
      }
    } else if (val.startsWith('grupo:')) {
      const grp = generalGroups.find((g) => g.grupoId === val.slice(6));
      if (grp) {
        setSelectedAreaIds(grp.items.map((it) => it.areaId));
      }
    }
  };

  const toggleAreaId = (id: string) => {
    setSelectedAreaIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvalMeta || generating) return;

    const targetAreas =
      areaScope === 'all'
        ? areasConocimiento
        : areasConocimiento.filter((a) => selectedAreaIds.includes(a.id));

    if (targetAreas.length === 0) {
      onNotify('Seleccione al menos un área de conocimiento', 'error');
      return;
    }

    setGenerating(true);
    try {
      const sortedAreas = [...targetAreas]
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        .map((area) => {
          const jefe = area.jefeAreaId ? docMap.get(area.jefeAreaId) : undefined;
          const jefeAreaNombre = jefe
            ? `${jefe.titulo ? jefe.titulo + ' ' : ''}${jefe.apellidosNombres}`
            : undefined;
          const areaDocentes = area.participantesIds
            .map((id) => docMap.get(id))
            .filter((d): d is NonNullable<typeof d> => Boolean(d))
            .sort((a, b) => {
              if (a.id === area.jefeAreaId) return -1;
              if (b.id === area.jefeAreaId) return 1;
              return a.apellidosNombres.localeCompare(b.apellidosNombres, 'es');
            });

          return {
            areaId: area.id,
            areaNombre: area.nombre,
            jefeAreaNombre,
            docentes: areaDocentes,
          };
        });

      const filename = await generateHojaFirmasPdf(institucion, {
        evaluacionNombre: selectedEvalMeta.nombre,
        evaluacionTipo: selectedEvalMeta.tipo,
        areas: sortedAreas,
        unaPaginaPorArea,
        incluirRecibidoCoordinacion: incluirRecibidoCoord,
      });

      onNotify(`Hoja de firmas descargada (${filename})`);
      onClose();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'No se pudo generar la hoja de firmas',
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
              Hoja de firmas de recepción por área
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Descarga un PDF listo para imprimir con firma del Jefe de Área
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

        <form onSubmit={handleGenerate} className="flex-1 overflow-y-auto overscroll-contain-y flex flex-col">
          <div className="flex-1 p-4 sm:p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Evaluación *
            </label>
            <select
              required
              value={selectedTarget}
              onChange={(e) => handleChangeTarget(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {generalGroups.length > 0 && (
                <optgroup label="Evaluaciones generales">
                  {generalGroups.map((g) => (
                    <option key={g.grupoId} value={`grupo:${g.grupoId}`}>
                      {g.nombre} ({g.tipo}) — General ({g.items.length} áreas)
                    </option>
                  ))}
                </optgroup>
              )}
              {evaluacionesArea.length > 0 && (
                <optgroup label="Evaluaciones por área">
                  {evaluacionesArea.map((ev) => {
                    const areaNom = areaMap.get(ev.areaId)?.nombre || 'Área';
                    return (
                      <option key={ev.id} value={`eval:${ev.id}`}>
                        {ev.nombre} — {areaNom} ({ev.tipo})
                      </option>
                    );
                  })}
                </optgroup>
              )}
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Áreas a incluir
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input
                  type="radio"
                  name="hojaFirmasScope"
                  checked={areaScope === 'all'}
                  onChange={() => setAreaScope('all')}
                  className="accent-[var(--brand-primary)]"
                />
                <span className="text-slate-800 dark:text-slate-200 font-medium">
                  Todas las áreas ({areasConocimiento.length})
                </span>
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input
                  type="radio"
                  name="hojaFirmasScope"
                  checked={areaScope === 'selected'}
                  onChange={() => setAreaScope('selected')}
                  className="accent-[var(--brand-primary)]"
                />
                <span className="text-slate-800 dark:text-slate-200 font-medium">
                  Seleccionar áreas
                </span>
              </label>
            </div>

            {areaScope === 'selected' && (
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {selectedAreaIds.length} de {areasConocimiento.length} seleccionada(s)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedAreaIds(
                        selectedAreaIds.length === areasConocimiento.length
                          ? []
                          : areasConocimiento.map((a) => a.id)
                      )
                    }
                    className="font-medium text-[var(--brand-primary)] dark:text-sky-400 hover:underline"
                  >
                    {selectedAreaIds.length === areasConocimiento.length
                      ? 'Desmarcar todas'
                      : 'Marcar todas'}
                  </button>
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {areasConocimiento.map((area) => {
                    const checked = selectedAreaIds.includes(area.id);
                    return (
                      <label
                        key={area.id}
                        className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <span className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAreaId(area.id)}
                            className="w-4 h-4 rounded border-slate-300"
                          />
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: area.color }}
                          />
                          <span>{area.nombre}</span>
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono-tabular">
                          {area.participantesIds.length} doc.
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Distribución de páginas
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input
                  type="radio"
                  name="hojaFirmasPaginacion"
                  checked={unaPaginaPorArea}
                  onChange={() => setUnaPaginaPorArea(true)}
                  className="accent-[var(--brand-primary)]"
                />
                <span className="text-slate-800 dark:text-slate-200 font-medium">
                  Una página por área
                </span>
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input
                  type="radio"
                  name="hojaFirmasPaginacion"
                  checked={!unaPaginaPorArea}
                  onChange={() => setUnaPaginaPorArea(false)}
                  className="accent-[var(--brand-primary)]"
                />
                <span className="text-slate-800 dark:text-slate-200 font-medium">
                  Continuo
                </span>
              </label>
            </div>

            <label className="flex items-center gap-2 pt-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={incluirRecibidoCoord}
                onChange={(e) => setIncluirRecibidoCoord(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300"
              />
              <span>Incluir espacio de firma "RECIBIDO: Coordinación Pedagógica"</span>
            </label>
          </div>

          </div>

          <div className="sticky bottom-0 z-10 px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3">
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
              disabled={generating || !selectedEvalMeta}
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
                  Descargar Hoja de firmas PDF
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
