import React, { useEffect, useMemo, useState } from 'react';
import { FileSignature, Loader2, X } from 'lucide-react';
import { Docente, InstitucionConfig, MesGestion } from '../../types';
import { generateHojaFirmasGestionPdf } from '../../utils/actasExport';

const MESES_NOMBRES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

interface HojaFirmasGestionModalProps {
  open: boolean;
  onClose: () => void;
  institucion: InstitucionConfig;
  docentes: Docente[];
  mesesGestion: MesGestion[];
  defaultMesId?: string;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const HojaFirmasGestionModal: React.FC<HojaFirmasGestionModalProps> = ({
  open,
  onClose,
  institucion,
  docentes,
  mesesGestion,
  defaultMesId,
  onNotify,
}) => {
  const [selectedMesId, setSelectedMesId] = useState(
    defaultMesId || mesesGestion[0]?.id || 'custom'
  );
  const [customMes, setCustomMes] = useState(
    MESES_NOMBRES[new Date().getMonth()] || 'Enero'
  );
  const [customAnio, setCustomAnio] = useState(String(new Date().getFullYear()));
  const [jornada, setJornada] = useState<'Todas' | 'Matutina' | 'Vespertina'>('Todas');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (defaultMesId && mesesGestion.some((m) => m.id === defaultMesId)) {
      setSelectedMesId(defaultMesId);
    } else if (mesesGestion.length > 0) {
      setSelectedMesId(mesesGestion[0].id);
    } else {
      setSelectedMesId('custom');
    }
    setJornada('Todas');
  }, [open, defaultMesId, mesesGestion]);

  const filteredDocentes = useMemo(() => {
    return docentes
      .filter((d) => {
        if (d.esAutoridad || d.estado !== 'Activo') return false;
        if (jornada !== 'Todas' && d.jornada !== jornada && d.jornada !== 'Ambas') {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.apellidosNombres.localeCompare(b.apellidosNombres, 'es'));
  }, [docentes, jornada]);

  if (!open) return null;

  const selectedMesObj =
    selectedMesId !== 'custom'
      ? mesesGestion.find((m) => m.id === selectedMesId)
      : undefined;

  const mesNombreLabel = selectedMesObj
    ? selectedMesObj.nombre
    : `${customMes} ${customAnio.trim() || new Date().getFullYear()}`;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating) return;

    setGenerating(true);
    try {
      const filename = await generateHojaFirmasGestionPdf(institucion, {
        mesNombre: mesNombreLabel,
        jornada,
        docentes: filteredDocentes,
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
      <div className="w-full max-w-md h-[100dvh] md:h-auto md:max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none md:rounded-xl shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0 pr-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Hoja de firmas – Gestión Participativa
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              PDF imprimible para registro físico de entrega mensual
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
              Mes *
            </label>
            <select
              value={selectedMesId}
              onChange={(e) => setSelectedMesId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {mesesGestion.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
              <option value="custom">Otro mes / año...</option>
            </select>
          </div>

          {selectedMesId === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Mes
                </label>
                <select
                  value={customMes}
                  onChange={(e) => setCustomMes(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {MESES_NOMBRES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Año
                </label>
                <input
                  type="number"
                  min={2020}
                  max={2100}
                  value={customAnio}
                  onChange={(e) => setCustomAnio(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Jornada
            </label>
            <select
              value={jornada}
              onChange={(e) =>
                setJornada(e.target.value as 'Todas' | 'Matutina' | 'Vespertina')
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="Todas">Todas</option>
              <option value="Matutina">Matutina</option>
              <option value="Vespertina">Vespertina</option>
            </select>
          </div>

          <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
            <span>Docentes activos incluidos (alfabético):</span>
            <span className="font-semibold font-mono-tabular text-slate-900 dark:text-slate-100">
              {filteredDocentes.length}
            </span>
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
              disabled={generating}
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
