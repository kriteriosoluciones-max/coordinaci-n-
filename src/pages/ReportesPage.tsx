import React, { useMemo, useState } from 'react';
import { FileSignature } from 'lucide-react';
import {
  InformeAreaBloque,
  InformeCumplimientoData,
  InformeCumplimientoSheet,
} from '../components/InformeCumplimiento';
import { HojaFirmasGestionModal } from '../components/secciones/HojaFirmasGestionModal';
import { HojaFirmasModal } from '../components/secciones/HojaFirmasModal';
import { HojaFirmasPlanificacionesModal } from '../components/secciones/HojaFirmasPlanificacionesModal';
import { HojaFirmasRevisionModal } from '../components/secciones/HojaFirmasRevisionModal';
import { useAppStore } from '../hooks/useAppStore';
import { EvaluacionAreaItem } from '../types';
import { formatFechaEcuador } from '../utils/dateUtils';

export const ReportesPage: React.FC = () => {
  const { state, notify } = useAppStore();
  const {
    institucion,
    docentes,
    mesesGestion,
    planificaciones,
    areasConocimiento,
    evaluacionesArea,
    revisiones,
    itemsPersonalizados,
    listas,
  } = state;

  const docentesActivos = useMemo(
    () => docentes.filter((d) => !d.esAutoridad && d.estado === 'Activo'),
    [docentes]
  );
  const docMap = useMemo(() => new Map(docentes.map((d) => [d.id, d])), [docentes]);

  const activeSections = listas.secciones.filter((s) => s.activa);
  const [selectedSeccionId, setSelectedSeccionId] = useState<string>(
    activeSections[0]?.id || 'sec-gestion'
  );
  const [selectedMesId, setSelectedMesId] = useState<string>(mesesGestion[0]?.id || '');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(planificaciones[0]?.id || '');
  const [evalReportMode, setEvalReportMode] = useState<'area' | 'general'>('area');
  const [selectedAreaId, setSelectedAreaId] = useState<string>(areasConocimiento[0]?.id || '');
  const [selectedEvalId, setSelectedEvalId] = useState<string>('');
  const [selectedGrupoId, setSelectedGrupoId] = useState<string>('');
  const [selectedRevId, setSelectedRevId] = useState<string>(revisiones[0]?.id || '');
  const [selectedCustomItemId, setSelectedCustomItemId] = useState<string>('');
  const [jornadaFiltro, setJornadaFiltro] = useState<string>('Todas');
  const [hojaGestionOpen, setHojaGestionOpen] = useState(false);
  const [hojaPlanOpen, setHojaPlanOpen] = useState(false);
  const [hojaEvalOpen, setHojaEvalOpen] = useState(false);
  const [hojaRevOpen, setHojaRevOpen] = useState(false);

  const selectedSeccion =
    activeSections.find((s) => s.id === selectedSeccionId) || activeSections[0];

  const activeMes =
    mesesGestion.find((m) => m.id === selectedMesId) || mesesGestion[0] || null;
  const activePlan =
    planificaciones.find((p) => p.id === selectedPlanId) || planificaciones[0] || null;
  const activeArea =
    areasConocimiento.find((a) => a.id === selectedAreaId) || areasConocimiento[0] || null;

  const evalsDeArea = useMemo(
    () => (activeArea ? evaluacionesArea.filter((ev) => ev.areaId === activeArea.id) : []),
    [evaluacionesArea, activeArea]
  );
  const activeEval =
    evalsDeArea.find((ev) => ev.id === selectedEvalId) || evalsDeArea[0] || null;

  const areaMap = useMemo(
    () => new Map(areasConocimiento.map((a) => [a.id, a])),
    [areasConocimiento]
  );

  const generalGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        grupoId: string;
        nombre: string;
        tipo: string;
        fechaLimite?: string;
        creadoEn: string;
        items: EvaluacionAreaItem[];
      }
    >();
    evaluacionesArea.forEach((ev) => {
      if (!ev.grupoId) return;
      const existing = map.get(ev.grupoId);
      if (existing) {
        existing.items.push(ev);
      } else {
        map.set(ev.grupoId, {
          grupoId: ev.grupoId,
          nombre: ev.nombre,
          tipo: ev.tipo,
          fechaLimite: ev.fechaLimite,
          creadoEn: ev.creadoEn,
          items: [ev],
        });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.creadoEn.localeCompare(b.creadoEn)
    );
  }, [evaluacionesArea]);

  const activeGeneralGroup =
    generalGroups.find((g) => g.grupoId === selectedGrupoId) ||
    generalGroups[0] ||
    null;

  const customItemsDeSeccion = useMemo(
    () =>
      selectedSeccion
        ? itemsPersonalizados.filter((i) => i.seccionId === selectedSeccion.id)
        : [],
    [itemsPersonalizados, selectedSeccion]
  );
  const activeCustomItem =
    customItemsDeSeccion.find((i) => i.id === selectedCustomItemId) ||
    customItemsDeSeccion[0] ||
    null;

  const activeRev =
    revisiones.find((r) => r.id === selectedRevId) || revisiones[0] || null;

  const informeData: InformeCumplimientoData = useMemo(() => {
    const filterByJornada = (list: typeof docentesActivos) =>
      jornadaFiltro === 'Todas'
        ? list
        : list.filter((d) => d.jornada === jornadaFiltro);

    if (selectedSeccion?.tipo === 'gestion') {
      const docs = filterByJornada(docentesActivos);
      const filas = activeMes
        ? docs.map((d, idx) => {
            const reg = activeMes.entregas?.[d.id];
            const entrego = Boolean(reg?.entregado);
            return {
              numero: idx + 1,
              docente: d,
              entrego,
              estado: entrego ? 'Entregado' : 'Pendiente',
              fechaEntrega: reg?.fecha || '',
              observacion: reg?.observacion || '',
            };
          })
        : [];
      return {
        tituloSeccion: selectedSeccion.nombre,
        seccionNombre: selectedSeccion.nombre,
        periodoNombre: activeMes?.nombre || 'Mes',
        subtituloFiltro: activeMes
          ? `Mes: ${activeMes.nombre}${
              activeMes.fechaLimite ? ` · Límite: ${formatFechaEcuador(activeMes.fechaLimite)}` : ''
            }`
          : 'Sin mes seleccionado',
        filas,
      };
    }

    if (selectedSeccion?.tipo === 'planificaciones') {
      const docs = filterByJornada(docentesActivos);
      const filas = activePlan
        ? docs.map((d, idx) => {
            const reg = activePlan.entregas?.[d.id];
            const entrego = Boolean(reg?.entregado);
            return {
              numero: idx + 1,
              docente: d,
              entrego,
              estado: reg?.estado || (entrego ? 'Entregado' : 'Pendiente'),
              fechaEntrega: reg?.fecha || '',
              observacion: reg?.observacion || '',
            };
          })
        : [];
      return {
        tituloSeccion: selectedSeccion.nombre,
        seccionNombre: selectedSeccion.nombre,
        periodoNombre: activePlan?.nombre || 'Planificacion',
        subtituloFiltro: activePlan
          ? `${activePlan.nombre} (${activePlan.tipo})${
              activePlan.fechaLimite ? ` · Límite: ${formatFechaEcuador(activePlan.fechaLimite)}` : ''
            }`
          : 'Sin planificación seleccionada',
        filas,
      };
    }

    if (selectedSeccion?.tipo === 'evaluaciones') {
      if (evalReportMode === 'general') {
        const areasSecciones: InformeAreaBloque[] = activeGeneralGroup
          ? activeGeneralGroup.items
              .map((ev) => {
                const area = areaMap.get(ev.areaId);
                if (!area) return null;
                const parts = filterByJornada(
                  area.participantesIds
                    .map((id) => docMap.get(id))
                    .filter((d): d is NonNullable<typeof d> => Boolean(d))
                );
                const jefe = area.jefeAreaId ? docMap.get(area.jefeAreaId) : undefined;
                const jefeNombre = jefe
                  ? `${jefe.titulo ? jefe.titulo + ' ' : ''}${jefe.apellidosNombres}`
                  : undefined;

                const filas = parts.map((d, idx) => {
                  const reg = ev.entregas?.[d.id];
                  const entrego = Boolean(reg?.entregado);
                  return {
                    numero: idx + 1,
                    docente: d,
                    entrego,
                    estado: reg?.estado || (entrego ? 'Entregado' : 'Pendiente'),
                    fechaEntrega: reg?.fecha || '',
                    observacion: reg?.observacion || '',
                  };
                });

                return {
                  areaId: area.id,
                  areaNombre: area.nombre,
                  areaColor: area.color,
                  jefeAreaNombre: jefeNombre,
                  filas,
                };
              })
              .filter((b): b is NonNullable<typeof b> => Boolean(b))
              .sort((a, b) => a.areaNombre.localeCompare(b.areaNombre, 'es'))
          : [];

        return {
          tituloSeccion: `${selectedSeccion.nombre} — Evaluación General`,
          seccionNombre: selectedSeccion.nombre,
          periodoNombre: activeGeneralGroup
            ? `${activeGeneralGroup.nombre}-General`
            : 'Evaluacion-General',
          subtituloFiltro: activeGeneralGroup
            ? `Evaluación: ${activeGeneralGroup.nombre} (${activeGeneralGroup.tipo})${
                activeGeneralGroup.fechaLimite
                  ? ` · Límite: ${formatFechaEcuador(activeGeneralGroup.fechaLimite)}`
                  : ''
              } · ${areasSecciones.length} área(s)`
            : 'Sin evaluaciones generales creadas',
          filas: [],
          areasSecciones,
        };
      }

      const parts = activeArea
        ? filterByJornada(
            activeArea.participantesIds
              .map((id) => docMap.get(id))
              .filter((d): d is NonNullable<typeof d> => Boolean(d))
          )
        : [];
      const jefe = activeArea?.jefeAreaId ? docMap.get(activeArea.jefeAreaId) : undefined;
      const jefeNombre = jefe
        ? `${jefe.titulo ? jefe.titulo + ' ' : ''}${jefe.apellidosNombres}`
        : undefined;

      const filas =
        activeArea && activeEval
          ? parts.map((d, idx) => {
              const reg = activeEval.entregas?.[d.id];
              const entrego = Boolean(reg?.entregado);
              return {
                numero: idx + 1,
                docente: d,
                entrego,
                estado: reg?.estado || (entrego ? 'Entregado' : 'Pendiente'),
                fechaEntrega: reg?.fecha || '',
                observacion: reg?.observacion || '',
              };
            })
          : [];

      return {
        tituloSeccion: `${selectedSeccion.nombre}${activeArea ? ` (${activeArea.nombre})` : ''}`,
        seccionNombre: selectedSeccion.nombre,
        periodoNombre:
          activeArea && activeEval
            ? `${activeArea.nombre}-${activeEval.nombre}`
            : activeArea?.nombre || 'Evaluacion',
        subtituloFiltro:
          activeArea && activeEval
            ? `Evaluación: ${activeEval.nombre} (${activeEval.tipo})${
                activeEval.fechaLimite ? ` · Límite: ${formatFechaEcuador(activeEval.fechaLimite)}` : ''
              }`
            : 'Seleccione un área y una evaluación',
        filas,
        jefeAreaNombre: jefeNombre,
      };
    }

    if (selectedSeccion?.tipo === 'revisiones') {
      const areaScope =
        activeRev?.alcance === 'area' && activeRev.areaId
          ? areaMap.get(activeRev.areaId)
          : undefined;
      const baseDocs = areaScope
        ? areaScope.participantesIds
            .map((id) => docMap.get(id))
            .filter(
              (d): d is NonNullable<typeof d> =>
                Boolean(d && !d.esAutoridad && d.estado === 'Activo')
            )
        : docentesActivos;
      const docs = filterByJornada(baseDocs);
      const jefe = areaScope?.jefeAreaId ? docMap.get(areaScope.jefeAreaId) : undefined;
      const jefeNombre = jefe
        ? `${jefe.titulo ? jefe.titulo + ' ' : ''}${jefe.apellidosNombres}`
        : undefined;

      const filas = activeRev
        ? docs.map((d, idx) => {
            const reg = activeRev.entregas?.[d.id];
            const entrego = Boolean(reg?.entregado);
            return {
              numero: idx + 1,
              docente: d,
              entrego,
              estado: reg?.estado || (entrego ? 'Entregado' : 'Pendiente'),
              fechaEntrega: reg?.fecha || '',
              observacion: reg?.observacion || '',
            };
          })
        : [];

      return {
        tituloSeccion: `${selectedSeccion.nombre}${areaScope ? ` (${areaScope.nombre})` : ''}`,
        seccionNombre: selectedSeccion.nombre,
        periodoNombre: activeRev?.nombre || 'Revision',
        subtituloFiltro: activeRev
          ? `${activeRev.nombre} (${activeRev.tipo})${
              areaScope ? ` · Área: ${areaScope.nombre}` : ' · Toda la institución'
            }${
              activeRev.fechaLimite ? ` · Límite: ${formatFechaEcuador(activeRev.fechaLimite)}` : ''
            }`
          : 'Sin documento de revisión seleccionado',
        filas,
        jefeAreaNombre: jefeNombre,
      };
    }

    // Custom section
    const docs = filterByJornada(docentesActivos);
    const filas = activeCustomItem
      ? docs.map((d, idx) => {
          const reg = activeCustomItem.entregas?.[d.id];
          const entrego = Boolean(reg?.entregado);
          return {
            numero: idx + 1,
            docente: d,
            entrego,
            estado: reg?.estado || (entrego ? 'Entregado' : 'Pendiente'),
            fechaEntrega: reg?.fecha || '',
            observacion: reg?.observacion || '',
          };
        })
      : [];
    return {
      tituloSeccion: selectedSeccion?.nombre || 'Informe',
      seccionNombre: selectedSeccion?.nombre || 'Informe',
      periodoNombre: activeCustomItem?.nombre || 'Registro',
      subtituloFiltro: activeCustomItem
        ? `${activeCustomItem.nombre} (${activeCustomItem.tipo})`
        : 'Sin registro seleccionado',
      filas,
    };
  }, [
    selectedSeccion,
    activeMes,
    activePlan,
    evalReportMode,
    activeArea,
    activeEval,
    activeGeneralGroup,
    activeRev,
    areaMap,
    activeCustomItem,
    jornadaFiltro,
    docentesActivos,
    docMap,
  ]);

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Hojas de firmas
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Acceso rápido para descargar en PDF las hojas de registro físico listas para imprimir
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            onClick={() => setHojaGestionOpen(true)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileSignature className="w-4 h-4 text-[var(--brand-primary)] dark:text-sky-400" />
            Gestión Participativa
          </button>
          <button
            type="button"
            disabled={planificaciones.length === 0}
            onClick={() => setHojaPlanOpen(true)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <FileSignature className="w-4 h-4 text-[var(--brand-primary)] dark:text-sky-400" />
            Planificaciones
          </button>
          <button
            type="button"
            disabled={generalGroups.length === 0 && evaluacionesArea.length === 0}
            onClick={() => setHojaEvalOpen(true)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <FileSignature className="w-4 h-4 text-[var(--brand-primary)] dark:text-sky-400" />
            Evaluaciones por Área
          </button>
          <button
            type="button"
            disabled={revisiones.length === 0}
            onClick={() => setHojaRevOpen(true)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <FileSignature className="w-4 h-4 text-[var(--brand-primary)] dark:text-sky-400" />
            Revisión de Documentos
          </button>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Configuración del Informe de Cumplimiento
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Seleccione la sección y el registro específico para descargar el informe en PDF o Excel
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Sección
            </label>
            <select
              value={selectedSeccion?.id || ''}
              onChange={(e) => setSelectedSeccionId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {activeSections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </div>

          {selectedSeccion?.tipo === 'gestion' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Mes
              </label>
              <select
                value={activeMes?.id || ''}
                onChange={(e) => setSelectedMesId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {mesesGestion.length === 0 ? (
                  <option value="">No hay meses creados</option>
                ) : (
                  mesesGestion.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          {selectedSeccion?.tipo === 'planificaciones' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Planificación
              </label>
              <select
                value={activePlan?.id || ''}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {planificaciones.length === 0 ? (
                  <option value="">No hay planificaciones</option>
                ) : (
                  planificaciones.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} ({p.tipo})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          {selectedSeccion?.tipo === 'evaluaciones' && (
            <>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Filtro de evaluación
                </label>
                <select
                  value={evalReportMode}
                  onChange={(e) =>
                    setEvalReportMode(e.target.value as 'area' | 'general')
                  }
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="area">Por área específica</option>
                  <option value="general">Evaluación general</option>
                </select>
              </div>

              {evalReportMode === 'general' ? (
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Evaluación general
                  </label>
                  <select
                    value={activeGeneralGroup?.grupoId || ''}
                    onChange={(e) => setSelectedGrupoId(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {generalGroups.length === 0 ? (
                      <option value="">Sin evaluaciones generales</option>
                    ) : (
                      generalGroups.map((g) => (
                        <option key={g.grupoId} value={g.grupoId}>
                          {g.nombre} ({g.tipo}) · {g.items.length} área(s)
                        </option>
                      ))
                    )}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Área de conocimiento
                    </label>
                    <select
                      value={activeArea?.id || ''}
                      onChange={(e) => {
                        setSelectedAreaId(e.target.value);
                        setSelectedEvalId('');
                      }}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      {areasConocimiento.length === 0 ? (
                        <option value="">No hay áreas creadas</option>
                      ) : (
                        areasConocimiento.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.nombre}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Evaluación
                    </label>
                    <select
                      value={activeEval?.id || ''}
                      onChange={(e) => setSelectedEvalId(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      {evalsDeArea.length === 0 ? (
                        <option value="">Sin evaluaciones</option>
                      ) : (
                        evalsDeArea.map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.nombre} ({ev.tipo})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </>
              )}
            </>
          )}

          {selectedSeccion?.tipo === 'revisiones' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Documento de revisión
              </label>
              <select
                value={activeRev?.id || ''}
                onChange={(e) => setSelectedRevId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {revisiones.length === 0 ? (
                  <option value="">Sin documentos de revisión</option>
                ) : (
                  revisiones.map((rev) => (
                    <option key={rev.id} value={rev.id}>
                      {rev.nombre} ({rev.tipo})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          {selectedSeccion?.tipo === 'personalizada' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Entrega
              </label>
              <select
                value={activeCustomItem?.id || ''}
                onChange={(e) => setSelectedCustomItemId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {customItemsDeSeccion.length === 0 ? (
                  <option value="">Sin entregas</option>
                ) : (
                  customItemsDeSeccion.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Jornada
            </label>
            <select
              value={jornadaFiltro}
              onChange={(e) => setJornadaFiltro(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="Todas">Todas</option>
              {listas.jornadas.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <InformeCumplimientoSheet
        institucion={institucion}
        data={informeData}
        onNotify={(msg, type) => notify(msg, type)}
      />

      <HojaFirmasGestionModal
        open={hojaGestionOpen}
        onClose={() => setHojaGestionOpen(false)}
        institucion={institucion}
        docentes={docentes}
        mesesGestion={mesesGestion}
        defaultMesId={activeMes?.id}
        onNotify={(msg, type) => notify(msg, type)}
      />

      <HojaFirmasPlanificacionesModal
        open={hojaPlanOpen}
        onClose={() => setHojaPlanOpen(false)}
        institucion={institucion}
        docentes={docentes}
        planificaciones={planificaciones}
        defaultPlanId={activePlan?.id}
        onNotify={(msg, type) => notify(msg, type)}
      />

      <HojaFirmasModal
        open={hojaEvalOpen}
        onClose={() => setHojaEvalOpen(false)}
        institucion={institucion}
        docentes={docentes}
        areasConocimiento={areasConocimiento}
        evaluacionesArea={evaluacionesArea}
        generalGroups={generalGroups}
        onNotify={(msg, type) => notify(msg, type)}
      />

      <HojaFirmasRevisionModal
        open={hojaRevOpen}
        onClose={() => setHojaRevOpen(false)}
        institucion={institucion}
        docentes={docentes}
        areasConocimiento={areasConocimiento}
        revisiones={revisiones}
        defaultRevisionId={activeRev?.id}
        onNotify={(msg, type) => notify(msg, type)}
      />
    </div>
  );
};
