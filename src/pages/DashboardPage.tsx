import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  AlertCircle,
  TrendingUp,
  ArrowRight,
  MessageCircle,
  Check,
  DatabaseZap,
} from 'lucide-react';
import { ComplianceBar } from '../components/ComplianceBar';
import { useAppStore } from '../hooks/useAppStore';
import { Docente, NavTabId } from '../types';
import { formatFechaEcuador, isDueThisWeek } from '../utils/dateUtils';
import { buildWhatsAppReminderV2, PendienteItemResumen } from '../utils/exportUtils';
import { formatPct, getComplianceColorHex } from '../utils/statusStyles';

interface DashboardPageProps {
  onNavigate: (tab: NavTabId) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const {
    state,
    dataLoading,
    isCoordinador,
    isLector,
    loadInitialNomina,
    notify,
  } = useAppStore();
  const {
    docentes,
    mesesGestion,
    planificaciones,
    areasConocimiento,
    evaluacionesArea,
    revisiones,
    itemsPersonalizados,
    listas,
    institucion,
  } = state;

  const [copiedDocId, setCopiedDocId] = useState<string | null>(null);
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [loadingNomina, setLoadingNomina] = useState(false);

  const docentesActivos = useMemo(
    () => docentes.filter((d) => !d.esAutoridad && d.estado === 'Activo'),
    [docentes]
  );

  const docMap = useMemo(() => new Map(docentes.map((d) => [d.id, d])), [docentes]);

  // Compliance calculations (1 decimal) directly from embedded entregas maps
  const statsPorSeccion = useMemo(() => {
    // 1. Gestión Participativa
    const gestionTotal = mesesGestion.length * docentesActivos.length;
    let gestionEntregados = 0;
    mesesGestion.forEach((m) => {
      docentesActivos.forEach((d) => {
        if (m.entregas[d.id]?.entregado) gestionEntregados += 1;
      });
    });

    // 2. Planificaciones
    const planTotal = planificaciones.length * docentesActivos.length;
    let planEntregados = 0;
    planificaciones.forEach((p) => {
      docentesActivos.forEach((d) => {
        if (p.entregas[d.id]?.entregado) planEntregados += 1;
      });
    });

    // 3. Evaluaciones por Área
    let evalTotal = 0;
    let evalEntregados = 0;
    areasConocimiento.forEach((area) => {
      const evs = evaluacionesArea.filter((ev) => ev.areaId === area.id);
      const parts = area.participantesIds.filter((pid) => docMap.has(pid));
      evalTotal += evs.length * parts.length;
      evs.forEach((ev) => {
        parts.forEach((pid) => {
          if (ev.entregas[pid]?.entregado) evalEntregados += 1;
        });
      });
    });

    // 4. Revisión de Documentos
    let revTotal = 0;
    let revEntregados = 0;
    const areaMapLocal = new Map(areasConocimiento.map((a) => [a.id, a]));
    revisiones.forEach((rev) => {
      const targetDocs =
        rev.alcance === 'area' && rev.areaId
          ? (() => {
              const area = areaMapLocal.get(rev.areaId);
              if (!area) return [];
              const idSet = new Set(area.participantesIds);
              return docentesActivos.filter((d) => idSet.has(d.id));
            })()
          : docentesActivos;
      revTotal += targetDocs.length;
      targetDocs.forEach((d) => {
        if (rev.entregas[d.id]?.entregado) revEntregados += 1;
      });
    });

    return listas.secciones
      .filter((s) => s.activa)
      .map((sec) => {
        if (sec.tipo === 'gestion') {
          return { seccion: sec, entregados: gestionEntregados, total: gestionTotal };
        }
        if (sec.tipo === 'planificaciones') {
          return { seccion: sec, entregados: planEntregados, total: planTotal };
        }
        if (sec.tipo === 'evaluaciones') {
          return { seccion: sec, entregados: evalEntregados, total: evalTotal };
        }
        if (sec.tipo === 'revisiones') {
          return { seccion: sec, entregados: revEntregados, total: revTotal };
        }
        const customItems = itemsPersonalizados.filter((i) => i.seccionId === sec.id);
        const cTotal = customItems.length * docentesActivos.length;
        let cEntregados = 0;
        customItems.forEach((item) => {
          docentesActivos.forEach((d) => {
            if (item.entregas[d.id]?.entregado) cEntregados += 1;
          });
        });
        return { seccion: sec, entregados: cEntregados, total: cTotal };
      });
  }, [
    listas.secciones,
    mesesGestion,
    planificaciones,
    areasConocimiento,
    evaluacionesArea,
    revisiones,
    itemsPersonalizados,
    docentesActivos,
    docMap,
  ]);

  const statsGlobal = useMemo(() => {
    const total = statsPorSeccion.reduce((acc, s) => acc + s.total, 0);
    const entregados = statsPorSeccion.reduce((acc, s) => acc + s.entregados, 0);
    return {
      total,
      entregados,
      ...formatPct(entregados, total),
    };
  }, [statsPorSeccion]);

  // Cumplimiento por Área de Conocimiento
  const statsPorArea = useMemo(() => {
    return areasConocimiento.map((area) => {
      const evs = evaluacionesArea.filter((ev) => ev.areaId === area.id);
      const parts = area.participantesIds.filter((pid) => docMap.has(pid));
      const total = evs.length * parts.length;
      let entregados = 0;
      evs.forEach((ev) => {
        parts.forEach((pid) => {
          if (ev.entregas[pid]?.entregado) entregados += 1;
        });
      });
      return {
        area,
        entregados,
        total,
        ...formatPct(entregados, total),
      };
    });
  }, [areasConocimiento, evaluacionesArea, docMap]);

  // Cumplimiento por Jornada
  const statsPorJornada = useMemo(() => {
    return listas.jornadas.map((jornada) => {
      const docsJornada = docentesActivos.filter((d) => d.jornada === jornada);
      const docIdsSet = new Set(docsJornada.map((d) => d.id));
      let total = 0;
      let entregados = 0;

      // Gestión
      mesesGestion.forEach((m) => {
        docsJornada.forEach((d) => {
          total += 1;
          if (m.entregas[d.id]?.entregado) entregados += 1;
        });
      });

      // Planificaciones
      planificaciones.forEach((p) => {
        docsJornada.forEach((d) => {
          total += 1;
          if (p.entregas[d.id]?.entregado) entregados += 1;
        });
      });

      // Evaluaciones por Área
      areasConocimiento.forEach((area) => {
        const evs = evaluacionesArea.filter((ev) => ev.areaId === area.id);
        const partsJornada = area.participantesIds.filter((pid) => docIdsSet.has(pid));
        evs.forEach((ev) => {
          partsJornada.forEach((pid) => {
            total += 1;
            if (ev.entregas[pid]?.entregado) entregados += 1;
          });
        });
      });

      // Revisión de Documentos
      revisiones.forEach((rev) => {
        const targetDocs =
          rev.alcance === 'area' && rev.areaId
            ? (() => {
                const area = areasConocimiento.find((a) => a.id === rev.areaId);
                if (!area) return [];
                const idSet = new Set(area.participantesIds);
                return docsJornada.filter((d) => idSet.has(d.id));
              })()
            : docsJornada;
        targetDocs.forEach((d) => {
          total += 1;
          if (rev.entregas[d.id]?.entregado) entregados += 1;
        });
      });

      return {
        jornada,
        entregados,
        total,
        ...formatPct(entregados, total),
      };
    });
  }, [
    listas.jornadas,
    docentesActivos,
    mesesGestion,
    planificaciones,
    areasConocimiento,
    evaluacionesArea,
    revisiones,
  ]);

  // Pendientes per teacher across all created months, planificaciones, and area evaluations
  const pendientesPorDocente = useMemo(() => {
    const map = new Map<string, { docente: Docente; pendientes: PendienteItemResumen[] }>();

    const pushPendiente = (doc: Docente, item: PendienteItemResumen) => {
      const entry = map.get(doc.id) || { docente: doc, pendientes: [] };
      entry.pendientes.push(item);
      map.set(doc.id, entry);
    };

    mesesGestion.forEach((m) => {
      docentesActivos.forEach((d) => {
        const reg = m.entregas[d.id];
        if (!reg?.entregado) {
          pushPendiente(d, {
            seccion: 'Gestión Participativa',
            documento: m.nombre,
            fechaLimite: m.fechaLimite,
            observacion: reg?.observacion,
          });
        }
      });
    });

    planificaciones.forEach((p) => {
      docentesActivos.forEach((d) => {
        const reg = p.entregas[d.id];
        if (!reg?.entregado) {
          pushPendiente(d, {
            seccion: 'Planificaciones',
            documento: `${p.nombre} (${p.tipo})`,
            fechaLimite: p.fechaLimite,
            estado: reg?.estado || 'Pendiente',
            observacion: reg?.observacion,
          });
        }
      });
    });

    areasConocimiento.forEach((area) => {
      const evs = evaluacionesArea.filter((ev) => ev.areaId === area.id);
      evs.forEach((ev) => {
        area.participantesIds.forEach((pid) => {
          const d = docMap.get(pid);
          if (!d || d.esAutoridad || d.estado !== 'Activo') return;
          const reg = ev.entregas[d.id];
          if (!reg?.entregado) {
            pushPendiente(d, {
              seccion: `Evaluaciones (${area.nombre})`,
              documento: `${ev.nombre} (${ev.tipo})`,
              fechaLimite: ev.fechaLimite,
              estado: reg?.estado || 'Pendiente',
              observacion: reg?.observacion,
            });
          }
        });
      });
    });

    revisiones.forEach((rev) => {
      const area =
        rev.alcance === 'area' && rev.areaId
          ? areasConocimiento.find((a) => a.id === rev.areaId)
          : undefined;
      const targetDocs = area
        ? docentesActivos.filter((d) => area.participantesIds.includes(d.id))
        : docentesActivos;
      targetDocs.forEach((d) => {
        const reg = rev.entregas[d.id];
        if (!reg?.entregado) {
          pushPendiente(d, {
            seccion: area ? `Revisión (${area.nombre})` : 'Revisión de Documentos',
            documento: `${rev.nombre} (${rev.tipo})`,
            fechaLimite: rev.fechaLimite,
            estado: reg?.estado || 'Pendiente',
            observacion: reg?.observacion,
          });
        }
      });
    });

    return Array.from(map.values()).sort(
      (a, b) => b.pendientes.length - a.pendientes.length
    );
  }, [
    mesesGestion,
    planificaciones,
    areasConocimiento,
    evaluacionesArea,
    revisiones,
    docentesActivos,
    docMap,
  ]);

  const totalPendientesCount = useMemo(
    () => pendientesPorDocente.reduce((acc, item) => acc + item.pendientes.length, 0),
    [pendientesPorDocente]
  );

  // Deadlines due this week
  const vencenEstaSemana = useMemo(() => {
    const items: {
      id: string;
      titulo: string;
      seccionNombre: string;
      seccionId: string;
      fechaLimite: string;
      pendientesCount: number;
    }[] = [];

    mesesGestion.forEach((m) => {
      if (isDueThisWeek(m.fechaLimite)) {
        const pend = docentesActivos.filter((d) => !m.entregas[d.id]?.entregado).length;
        if (pend > 0) {
          items.push({
            id: m.id,
            titulo: m.nombre,
            seccionNombre: 'Gestión Participativa',
            seccionId: 'sec-gestion',
            fechaLimite: m.fechaLimite!,
            pendientesCount: pend,
          });
        }
      }
    });

    planificaciones.forEach((p) => {
      if (isDueThisWeek(p.fechaLimite)) {
        const pend = docentesActivos.filter((d) => !p.entregas[d.id]?.entregado).length;
        if (pend > 0) {
          items.push({
            id: p.id,
            titulo: `${p.nombre} (${p.tipo})`,
            seccionNombre: 'Planificaciones',
            seccionId: 'sec-planificaciones',
            fechaLimite: p.fechaLimite!,
            pendientesCount: pend,
          });
        }
      }
    });

    evaluacionesArea.forEach((ev) => {
      if (isDueThisWeek(ev.fechaLimite)) {
        const area = areasConocimiento.find((a) => a.id === ev.areaId);
        if (!area) return;
        const pend = area.participantesIds.filter(
          (pid) => !ev.entregas[pid]?.entregado
        ).length;
        if (pend > 0) {
          items.push({
            id: ev.id,
            titulo: `${ev.nombre} (${area.nombre})`,
            seccionNombre: 'Evaluaciones por Área',
            seccionId: 'sec-evaluaciones',
            fechaLimite: ev.fechaLimite!,
            pendientesCount: pend,
          });
        }
      }
    });

    revisiones.forEach((rev) => {
      if (isDueThisWeek(rev.fechaLimite)) {
        const area =
          rev.alcance === 'area' && rev.areaId
            ? areasConocimiento.find((a) => a.id === rev.areaId)
            : undefined;
        const targetDocs = area
          ? docentesActivos.filter((d) => area.participantesIds.includes(d.id))
          : docentesActivos;
        const pend = targetDocs.filter((d) => !rev.entregas[d.id]?.entregado).length;
        if (pend > 0) {
          items.push({
            id: rev.id,
            titulo: `${rev.nombre} (${rev.tipo})`,
            seccionNombre: area ? `Revisión (${area.nombre})` : 'Revisión de Documentos',
            seccionId: 'sec-revisiones',
            fechaLimite: rev.fechaLimite!,
            pendientesCount: pend,
          });
        }
      }
    });

    return items;
  }, [
    mesesGestion,
    planificaciones,
    evaluacionesArea,
    revisiones,
    areasConocimiento,
    docentesActivos,
  ]);

  const handleCopyWhatsApp = async (docente: Docente, pendientes: PendienteItemResumen[]) => {
    const text = buildWhatsAppReminderV2({
      docente,
      pendientes,
      institucion,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDocId(docente.id);
      notify(`Recordatorio de ${docente.apellidosNombres} copiado para WhatsApp`);
      setTimeout(() => setCopiedDocId(null), 2200);
    } catch {
      setPreviewDocId(docente.id);
      notify('Puede copiar el recordatorio desde la vista previa.', 'info');
    }
  };

  const handleCargarNomina = async () => {
    setLoadingNomina(true);
    try {
      await loadInitialNomina();
      notify('Nómina inicial de 42 docentes cargada en Firestore');
    } finally {
      setLoadingNomina(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Initial Nomina Banner when Firestore docentes collection is empty */}
      {!dataLoading && docentes.length === 0 && isCoordinador && (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Nómina docente vacía en Firestore
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              La colección de docentes aún no tiene registros. Puede cargar automáticamente la nómina institucional inicial de 42 docentes.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingNomina}
            onClick={handleCargarNomina}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <DatabaseZap className="w-4 h-4" />
            {loadingNomina ? 'Cargando nómina…' : 'Cargar nómina inicial'}
          </button>
        </div>
      )}

      {/* KPI Strip: 2 columns on mobile, 4 columns on xl desktop */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3.5 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="truncate">Cumplimiento</span>
            <TrendingUp className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {statsGlobal.pctLabel}
            </span>
            <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {statsGlobal.entregados}/{statsGlobal.total}
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, statsGlobal.pctNumber)}%`,
                backgroundColor: getComplianceColorHex(statsGlobal.pctNumber),
              }}
            />
          </div>
        </div>

        <div className="p-3.5 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="truncate">Vencen pronto</span>
            <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {vencenEstaSemana.length}
            </span>
            <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              en 7 días
            </span>
          </div>
          <p className="mt-3 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
            Activos:{' '}
            <strong className="text-slate-800 dark:text-slate-200 tabular-nums">
              {docentesActivos.length}
            </strong>{' '}
            docentes
          </p>
        </div>

        <div className="p-3.5 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="truncate">Pendientes</span>
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {totalPendientesCount}
            </span>
            <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {pendientesPorDocente.length} doc.
            </span>
          </div>
          <p className="mt-3 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
            M:{mesesGestion.length} · P:{planificaciones.length} · Á:{areasConocimiento.length} · R:{revisiones.length}
          </p>
        </div>

        {/* Section Breakdown */}
        <div className="col-span-2 xl:col-span-1 p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
            Cumplimiento por sección
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
            {statsPorSeccion.map((item) =>
              isLector ? (
                <div key={item.seccion.id}>
                  <ComplianceBar
                    compact
                    label={item.seccion.nombre}
                    entregados={item.entregados}
                    totalEsperado={item.total}
                  />
                </div>
              ) : (
                <button
                  key={item.seccion.id}
                  type="button"
                  onClick={() => onNavigate(`seccion:${item.seccion.id}`)}
                  className="w-full text-left group min-h-[44px] flex flex-col justify-center"
                >
                  <ComplianceBar
                    compact
                    label={item.seccion.nombre}
                    entregados={item.entregados}
                    totalEsperado={item.total}
                  />
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Charts Row: Cumplimiento por Área & por Jornada (100% width stacked on mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="w-full lg:col-span-2 p-4 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Cumplimiento por área de conocimiento
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Verde ≥ 90% · Amarillo 70–89% · Rojo &lt; 70%
              </p>
            </div>
            {!isLector && (
              <button
                type="button"
                onClick={() => onNavigate('seccion:sec-evaluaciones')}
                className="min-h-[44px] sm:min-h-0 px-2 text-xs font-medium text-[var(--brand-primary)] dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Ver áreas
              </button>
            )}
          </div>

          {statsPorArea.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No hay áreas de conocimiento creadas aún.
              </p>
              {isCoordinador && (
                <button
                  type="button"
                  onClick={() => onNavigate('seccion:sec-evaluaciones')}
                  className="min-h-[44px] px-3 text-xs font-medium text-[var(--brand-primary)] dark:text-blue-400 hover:underline"
                >
                  Crear primera área de conocimiento
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {statsPorArea.map((item) => (
                <ComplianceBar
                  key={item.area.id}
                  label={item.area.nombre}
                  entregados={item.entregados}
                  totalEsperado={item.total}
                />
              ))}
            </div>
          )}
        </div>

        {/* Cumplimiento por Jornada */}
        <div className="w-full p-4 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Cumplimiento por jornada
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-6">
              Matutina, Vespertina y Ambas
            </p>

            <div className="grid grid-cols-3 gap-4 items-end h-44 pt-4 border-b border-slate-200 dark:border-slate-800 pb-2">
              {statsPorJornada.slice(0, 3).map((j) => (
                <div key={j.jornada} className="flex flex-col items-center h-full justify-end">
                  <span className="text-xs font-mono-tabular font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    {j.pctLabel}
                  </span>
                  <div className="w-full max-w-[48px] bg-slate-100 dark:bg-slate-800 rounded-t-md h-28 flex items-end overflow-hidden">
                    <div
                      className="w-full rounded-t-md transition-all duration-300"
                      style={{
                        height: `${j.pctNumber}%`,
                        backgroundColor: getComplianceColorHex(j.pctNumber),
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-4 pt-2 text-center">
              {statsPorJornada.slice(0, 3).map((j) => (
                <div key={j.jornada}>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                    {j.jornada}
                  </p>
                  <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                    {j.entregados}/{j.total}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('reportes')}
            className="mt-6 w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Generar informe de cumplimiento
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Lista Pendientes (WhatsApp) + Vencen esta semana */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Docentes con pendientes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Copie un recordatorio personalizado para enviar por WhatsApp
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0">
              {pendientesPorDocente.length} docente(s)
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[380px] overflow-y-auto overscroll-contain-y">
            {pendientesPorDocente.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No hay entregas pendientes registradas.
              </div>
            ) : (
              pendientesPorDocente.map(({ docente, pendientes }) => {
                const isCopied = copiedDocId === docente.id;
                const isPreview = previewDocId === docente.id;
                const previewText = isPreview
                  ? buildWhatsAppReminderV2({ docente, pendientes, institucion })
                  : '';

                return (
                  <div
                    key={docente.id}
                    className="p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {docente.titulo ? `${docente.titulo} ` : ''}
                          {docente.apellidosNombres}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className="font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                            {pendientes.length} pendiente(s)
                          </span>
                          {' · '}
                          {docente.jornada || 'Sin jornada'}
                          {docente.celular ? ` · ${docente.celular}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewDocId(isPreview ? null : docente.id)}
                          className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          {isPreview ? 'Ocultar' : 'Ver texto'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyWhatsApp(docente, pendientes)}
                          className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap transition-colors"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <MessageCircle className="w-3.5 h-3.5" />
                              Copiar WhatsApp
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {isPreview && (
                      <div className="mt-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap font-mono-tabular">
                        {previewText}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Vencen esta semana */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Entregas que vencen esta semana
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Entregas activas con fecha límite en los próximos 7 días
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0">
              {vencenEstaSemana.length} ítem(s)
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
            {vencenEstaSemana.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No hay entregas con fecha límite próxima en los siguientes 7 días.
              </div>
            ) : (
              vencenEstaSemana.map((item) => (
                <div
                  key={item.id}
                  className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.titulo}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.seccionNombre} · Límite:{' '}
                      <span className="font-mono-tabular font-medium text-slate-700 dark:text-slate-300">
                        {formatFechaEcuador(item.fechaLimite)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono-tabular font-semibold text-rose-600 dark:text-rose-400">
                      {item.pendientesCount} pend.
                    </span>
                    {!isLector && (
                      <button
                        type="button"
                        onClick={() => onNavigate(`seccion:${item.seccionId}`)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Ir a la sección"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
