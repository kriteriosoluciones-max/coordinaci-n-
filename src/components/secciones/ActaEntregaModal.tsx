import React, { useEffect, useMemo, useState } from 'react';
import { FileCheck2, Loader2, X, AlertCircle } from 'lucide-react';
import {
  ActaDocumentoItem,
  ActaEntregaRecepcion,
  AreaConocimiento,
  CalidadReceptor,
  Docente,
  EvaluacionAreaItem,
  InstitucionConfig,
  ListasConfig,
} from '../../types';
import { getTodayISO } from '../../utils/dateUtils';
import { generateActaEntregaPdf } from '../../utils/actasExport';

export interface GeneralEvalGroupOption {
  grupoId: string;
  nombre: string;
  tipo: string;
  fechaLimite?: string;
  items: EvaluacionAreaItem[];
}

interface ActaEntregaModalProps {
  open: boolean;
  onClose: () => void;
  institucion: InstitucionConfig;
  listas: ListasConfig;
  docentes: Docente[];
  areasConocimiento: AreaConocimiento[];
  evaluacionesArea: EvaluacionAreaItem[];
  generalGroups: GeneralEvalGroupOption[];
  defaultTarget?: string; // "grupo:<id>" | "eval:<id>"
  onCreateActa: (
    payload: Omit<
      ActaEntregaRecepcion,
      'id' | 'numero' | 'correlativo' | 'anioLectivo' | 'creadoEn' | 'creadoPor'
    >
  ) => Promise<ActaEntregaRecepcion>;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const CALIDADES: CalidadReceptor[] = [
  'Representante legal',
  'Presidente/a del Comité de Padres de Familia',
  'Delegado/a del Comité de Padres de Familia',
  'Otro',
];

function normalizeTxt(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function matchesCursoFilter(docCursos: string, filtroCurso: string): boolean {
  if (!filtroCurso || filtroCurso === 'Todos') return true;
  const hay = normalizeTxt(docCursos);
  if (!hay) return false;
  const needle = normalizeTxt(filtroCurso);
  if (hay.includes(needle)) return true;

  // Permitir coincidencia sin "egb" (ej. "8vo EGB A" <-> "8vo A")
  const sinEgb = needle.replace(/\begb\b/g, '').replace(/\s+/g, ' ').trim();
  if (sinEgb && hay.includes(sinEgb)) return true;

  // Permitir coincidencia con rangos tipo "4to A-B"
  const parts = sinEgb.split(' ');
  if (parts.length >= 2) {
    const grado = parts[0];
    const paralelo = parts[parts.length - 1];
    if (hay.includes(`${grado} `) && hay.includes(paralelo)) {
      return true;
    }
  }
  return false;
}

function matchesJornadaFilter(docJornada: string, filtroJornada: string): boolean {
  if (!filtroJornada || filtroJornada === 'Todas') return true;
  const jDoc = normalizeTxt(docJornada);
  const jFil = normalizeTxt(filtroJornada);
  if (!jDoc) return false;
  if (jDoc === jFil) return true;
  if (jDoc === 'ambas' && (jFil === 'matutina' || jFil === 'vespertina')) return true;
  return false;
}

export const ActaEntregaModal: React.FC<ActaEntregaModalProps> = ({
  open,
  onClose,
  institucion,
  listas,
  docentes,
  areasConocimiento,
  evaluacionesArea,
  generalGroups,
  defaultTarget,
  onCreateActa,
  onNotify,
}) => {
  const areaMap = useMemo(
    () => new Map(areasConocimiento.map((a) => [a.id, a])),
    [areasConocimiento]
  );
  const docMap = useMemo(() => new Map(docentes.map((d) => [d.id, d])), [docentes]);

  const coordCedulaSugerida = useMemo(() => {
    const coordNorm = normalizeTxt(institucion.nombreCoordinador || '');
    if (!coordNorm) return '';
    const match = docentes.find((d) =>
      coordNorm.includes(normalizeTxt(d.apellidosNombres)) ||
      normalizeTxt(d.apellidosNombres).includes(coordNorm)
    );
    return match?.cedula || '';
  }, [docentes, institucion.nombreCoordinador]);

  const firstTarget = useMemo(() => {
    if (defaultTarget) return defaultTarget;
    if (generalGroups.length > 0) return `grupo:${generalGroups[0].grupoId}`;
    if (evaluacionesArea.length > 0) return `eval:${evaluacionesArea[0].id}`;
    return '';
  }, [defaultTarget, generalGroups, evaluacionesArea]);

  const [selectedTarget, setSelectedTarget] = useState(firstTarget);
  const [filtroCurso, setFiltroCurso] = useState('Todos');
  const [filtroJornada, setFiltroJornada] = useState('Todas');

  // Datos de quien RECIBE
  const [recibeNombres, setRecibeNombres] = useState('');
  const [recibeCedula, setRecibeCedula] = useState('');
  const [calidadTipo, setCalidadTipo] = useState<CalidadReceptor>('Representante legal');
  const [calidadOtro, setCalidadOtro] = useState('');
  const [recibeCurso, setRecibeCurso] = useState('');

  // Datos de quien ENTREGA
  const [entregaNombre, setEntregaNombre] = useState(institucion.nombreCoordinador || '');
  const [entregaCargo, setEntregaCargo] = useState('Coordinador/a Pedagógico/a');
  const [entregaCedula, setEntregaCedula] = useState(coordCedulaSugerida);

  const [fechaEntrega, setFechaEntrega] = useState(getTodayISO());
  const [plazoDevolucion, setPlazoDevolucion] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedTarget(firstTarget);
    setFiltroCurso('Todos');
    setFiltroJornada('Todas');
    setRecibeNombres('');
    setRecibeCedula('');
    setCalidadTipo('Representante legal');
    setCalidadOtro('');
    setRecibeCurso('');
    setEntregaNombre(institucion.nombreCoordinador || 'Coordinador/a Pedagógico/a');
    setEntregaCargo('Coordinador/a Pedagógico/a');
    setEntregaCedula(coordCedulaSugerida);
    setFechaEntrega(getTodayISO());
    setPlazoDevolucion('');
    setObservaciones('');
  }, [open, firstTarget, institucion.nombreCoordinador, coordCedulaSugerida]);

  const resolvedSelection = useMemo(() => {
    if (!selectedTarget) return null;
    if (selectedTarget.startsWith('grupo:')) {
      const gId = selectedTarget.slice(6);
      const grp = generalGroups.find((g) => g.grupoId === gId);
      if (!grp) return null;
      return {
        mode: 'grupo' as const,
        grupoId: grp.grupoId,
        evaluacionNombre: grp.nombre,
        evaluacionTipo: grp.tipo,
        evals: grp.items,
      };
    }
    if (selectedTarget.startsWith('eval:')) {
      const eId = selectedTarget.slice(5);
      const ev = evaluacionesArea.find((e) => e.id === eId);
      if (!ev) return null;
      return {
        mode: 'eval' as const,
        evaluacionId: ev.id,
        areaNombre: areaMap.get(ev.areaId)?.nombre,
        evaluacionNombre: ev.nombre,
        evaluacionTipo: ev.tipo,
        evals: [ev],
      };
    }
    return null;
  }, [selectedTarget, generalGroups, evaluacionesArea, areaMap]);

  const documentosEntregados = useMemo<ActaDocumentoItem[]>(() => {
    if (!resolvedSelection) return [];
    const items: ActaDocumentoItem[] = [];

    const sortedEvals = [...resolvedSelection.evals].sort((a, b) => {
      const na = areaMap.get(a.areaId)?.nombre || '';
      const nb = areaMap.get(b.areaId)?.nombre || '';
      return na.localeCompare(nb, 'es');
    });

    sortedEvals.forEach((ev) => {
      const area = areaMap.get(ev.areaId);
      if (!area) return;
      const jefe = area.jefeAreaId ? docMap.get(area.jefeAreaId) : undefined;
      const jefeNombre = jefe
        ? `${jefe.titulo ? jefe.titulo + ' ' : ''}${jefe.apellidosNombres}`
        : 'Sin designar';

      const participantes = area.participantesIds
        .map((id) => docMap.get(id))
        .filter((d): d is NonNullable<typeof d> => Boolean(d))
        .sort((a, b) => a.apellidosNombres.localeCompare(b.apellidosNombres, 'es'));

      participantes.forEach((docente) => {
        const reg = ev.entregas?.[docente.id];
        if (!reg?.entregado) return;
        if (!matchesCursoFilter(docente.cursos || '', filtroCurso)) return;
        if (!matchesJornadaFilter(docente.jornada || '', filtroJornada)) return;

        items.push({
          docenteId: docente.id,
          docenteNombre: docente.apellidosNombres,
          docenteTitulo: docente.titulo || '',
          areaId: area.id,
          areaNombre: area.nombre,
          jefeAreaNombre: jefeNombre,
          evaluacionId: ev.id,
          evaluacionNombre: ev.nombre,
          cursoParalelo: docente.cursos || '—',
          fechaEntregaDocente: reg.fecha || '',
          observacion: reg.observacion || '',
        });
      });
    });

    return items;
  }, [resolvedSelection, areaMap, docMap, filtroCurso, filtroJornada]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedSelection || submitting) return;

    if (documentosEntregados.length === 0) {
      onNotify('No hay evaluaciones entregadas para generar el acta', 'error');
      return;
    }

    const calidadFinal =
      calidadTipo === 'Otro' ? calidadOtro.trim() : calidadTipo;
    if (!calidadFinal) {
      onNotify('Especifique la calidad de quien recibe', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await onCreateActa({
        ...(resolvedSelection.mode === 'grupo'
          ? { grupoId: resolvedSelection.grupoId }
          : {
              evaluacionId: resolvedSelection.evaluacionId,
              areaNombre: resolvedSelection.areaNombre,
            }),
        evaluacionNombre: resolvedSelection.evaluacionNombre,
        evaluacionTipo: resolvedSelection.evaluacionTipo,
        filtroCurso: filtroCurso !== 'Todos' ? filtroCurso : undefined,
        filtroJornada: filtroJornada !== 'Todas' ? filtroJornada : undefined,
        recibe: {
          nombres: recibeNombres.trim(),
          cedula: recibeCedula.trim(),
          calidad: calidadFinal,
          calidadTipo,
          ...(calidadTipo === 'Otro' ? { calidadOtro: calidadOtro.trim() } : {}),
          cursoParalelo: recibeCurso.trim(),
        },
        entrega: {
          nombre: entregaNombre.trim(),
          cargo: entregaCargo.trim(),
          cedula: entregaCedula.trim(),
        },
        fecha: fechaEntrega || getTodayISO(),
        plazoDevolucion: plazoDevolucion || undefined,
        observaciones: observaciones.trim() || undefined,
        documentos: documentosEntregados,
      });

      const filename = await generateActaEntregaPdf(institucion, created);
      onNotify(`Acta ${created.numero} guardada y descargada (${filename})`);
      onClose();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'No se pudo generar el acta',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl h-[100dvh] md:h-auto md:max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none md:rounded-xl shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0 pr-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Acta de entrega-recepción de evaluaciones
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Para padres de familia y/o representantes legales · Se genera PDF con Anexo 1 automático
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto overscroll-contain-y flex flex-col">
          <div className="flex-1 p-4 sm:p-6 space-y-5">
            {/* Selección de evaluación y filtros */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Evaluación *
              </label>
              <select
                required
                value={selectedTarget}
                onChange={(e) => setSelectedTarget(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {generalGroups.length > 0 && (
                  <optgroup label="Evaluaciones generales (todas las áreas del grupo)">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Filtrar por curso / paralelo (opcional)
                </label>
                <select
                  value={filtroCurso}
                  onChange={(e) => setFiltroCurso(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="Todos">Todos los cursos</option>
                  {listas.cursosParalelos.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Filtrar por jornada (opcional)
                </label>
                <select
                  value={filtroJornada}
                  onChange={(e) => setFiltroJornada(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="Todas">Todas las jornadas</option>
                  {listas.jornadas.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border ${
                documentosEntregados.length > 0
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
              }`}
            >
              {documentosEntregados.length > 0 ? (
                <FileCheck2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>
                {documentosEntregados.length > 0
                  ? `${documentosEntregados.length} evaluación(es) entregada(s) serán incluidas en el Anexo 1.`
                  : 'No hay evaluaciones entregadas con la selección y filtros actuales.'}
              </span>
            </div>
          </div>

          {/* Datos de quien RECIBE */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Datos de quien recibe
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nombres completos *
                </label>
                <input
                  type="text"
                  required
                  value={recibeNombres}
                  onChange={(e) => setRecibeNombres(e.target.value)}
                  placeholder="Ej. María Fernanda López Pérez"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Número de cédula *
                </label>
                <input
                  type="text"
                  required
                  value={recibeCedula}
                  onChange={(e) => setRecibeCedula(e.target.value)}
                  placeholder="Ej. 1712345678"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Curso / paralelo que representa *
                </label>
                <input
                  type="text"
                  required
                  list="cursos-acta-list"
                  value={recibeCurso}
                  onChange={(e) => setRecibeCurso(e.target.value)}
                  placeholder="Ej. 8vo EGB A"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
                <datalist id="cursos-acta-list">
                  {listas.cursosParalelos.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div className={calidadTipo === 'Otro' ? '' : 'sm:col-span-2'}>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Calidad en que recibe *
                </label>
                <select
                  value={calidadTipo}
                  onChange={(e) => setCalidadTipo(e.target.value as CalidadReceptor)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {CALIDADES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {calidadTipo === 'Otro' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Especifique calidad *
                  </label>
                  <input
                    type="text"
                    required
                    value={calidadOtro}
                    onChange={(e) => setCalidadOtro(e.target.value)}
                    placeholder="Ej. Vocal del Comité"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Datos de quien ENTREGA */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Datos de quien entrega
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={entregaNombre}
                  onChange={(e) => setEntregaNombre(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Cargo *
                </label>
                <input
                  type="text"
                  required
                  value={entregaCargo}
                  onChange={(e) => setEntregaCargo(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Cédula (opcional)
                </label>
                <input
                  type="text"
                  value={entregaCedula}
                  onChange={(e) => setEntregaCedula(e.target.value)}
                  placeholder="C.I."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                />
              </div>
            </div>
          </div>

          {/* Fechas y observaciones */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Fecha de entrega *
                </label>
                <input
                  type="date"
                  required
                  value={fechaEntrega}
                  onChange={(e) => setFechaEntrega(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Plazo de devolución (opcional)
                </label>
                <input
                  type="date"
                  value={plazoDevolucion}
                  onChange={(e) => setPlazoDevolucion(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Si se deja vacío, la cláusula indicará un plazo máximo de 48 horas.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Observaciones (opcional)
              </label>
              <textarea
                rows={2}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Observaciones adicionales para el acta..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          </div>

          <div className="sticky bottom-0 z-10 px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2 min-h-[44px] md:min-h-0 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || !resolvedSelection}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[44px] md:min-h-0 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generando acta...
                </>
              ) : (
                'Guardar y descargar Acta PDF'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
