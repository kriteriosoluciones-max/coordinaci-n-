import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  CheckCheck,
  Square,
  Trash2,
  Pencil,
  FileBarChart2,
  FileSignature,
  BookOpen,
  X,
  Table2,
  ListChecks,
} from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import { PlanificacionItem, SeccionConfig } from '../../types';
import { formatFechaEcuador } from '../../utils/dateUtils';
import { formatPct, getComplianceColorHex, getEstadoStyleByName } from '../../utils/statusStyles';
import { ComplianceBar } from '../ComplianceBar';
import { ConfirmModal } from '../ConfirmModal';
import {
  InformeCumplimientoData,
  InformeCumplimientoModal,
} from '../InformeCumplimiento';
import { HojaFirmasPlanificacionesModal } from './HojaFirmasPlanificacionesModal';
import { MobileDeliveryCard } from './MobileDeliveryCard';

interface PlanificacionesViewProps {
  seccion: SeccionConfig;
}

export const PlanificacionesView: React.FC<PlanificacionesViewProps> = ({ seccion }) => {
  const {
    state,
    isCoordinador,
    addPlanificacion,
    updatePlanificacion,
    deletePlanificacion,
    setEntregaPlanificacion,
    batchSetPlanificacion,
    notify,
  } = useAppStore();

  const { docentes, planificaciones, listas, institucion } = state;

  const docentesActivos = useMemo(
    () => docentes.filter((d) => !d.esAutoridad && d.estado === 'Activo'),
    [docentes]
  );

  const [selectedPlanId, setSelectedPlanId] = useState<string>(planificaciones[0]?.id || '');
  const [vistaModo, setVistaModo] = useState<'lista' | 'matriz'>('lista');
  const [search, setSearch] = useState('');
  const [jornadaFiltro, setJornadaFiltro] = useState('Todas');
  const [estadoFiltro, setEstadoFiltro] = useState('Todos');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanificacionItem | null>(null);
  const [nombreInput, setNombreInput] = useState('');
  const [tipoInput, setTipoInput] = useState(listas.tiposPlanificacion[0] || 'PCA');
  const [fechaLimiteInput, setFechaLimiteInput] = useState('');

  const [planToDelete, setPlanToDelete] = useState<string | null>(null);
  const [informeData, setInformeData] = useState<InformeCumplimientoData | null>(null);
  const [hojaFirmasOpen, setHojaFirmasOpen] = useState(false);

  const activePlan = useMemo(
    () => planificaciones.find((p) => p.id === selectedPlanId) || planificaciones[0] || null,
    [planificaciones, selectedPlanId]
  );

  const globalStats = useMemo(() => {
    const totalEsperado = planificaciones.length * docentesActivos.length;
    let entregados = 0;
    planificaciones.forEach((p) => {
      docentesActivos.forEach((d) => {
        if (p.entregas[d.id]?.entregado) entregados += 1;
      });
    });
    return { entregados, totalEsperado };
  }, [planificaciones, docentesActivos]);

  const activePlanStats = useMemo(() => {
    if (!activePlan) return { entregados: 0, totalEsperado: 0 };
    let entregados = 0;
    docentesActivos.forEach((d) => {
      if (activePlan.entregas[d.id]?.entregado) entregados += 1;
    });
    return { entregados, totalEsperado: docentesActivos.length };
  }, [activePlan, docentesActivos]);

  const activePlanPct = formatPct(
    activePlanStats.entregados,
    activePlanStats.totalEsperado
  );

  const filteredDocentes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docentesActivos.filter((d) => {
      if (q) {
        const hit =
          d.apellidosNombres.toLowerCase().includes(q) ||
          d.cedula.includes(q) ||
          d.cursos.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (jornadaFiltro !== 'Todas' && d.jornada !== jornadaFiltro) return false;
      if (vistaModo === 'lista' && estadoFiltro !== 'Todos' && activePlan) {
        const reg = activePlan.entregas[d.id];
        if (estadoFiltro === 'Sin entregar') {
          if (reg?.entregado) return false;
        } else if (reg?.estado !== estadoFiltro) {
          return false;
        }
      }
      return true;
    });
  }, [docentesActivos, search, jornadaFiltro, estadoFiltro, activePlan, vistaModo]);

  const openCreateModal = () => {
    setEditingPlan(null);
    setNombreInput('');
    setTipoInput(listas.tiposPlanificacion[0] || 'PCA');
    setFechaLimiteInput('');
    setModalOpen(true);
  };

  const openEditModal = (plan: PlanificacionItem) => {
    setEditingPlan(plan);
    setNombreInput(plan.nombre);
    setTipoInput(plan.tipo);
    setFechaLimiteInput(plan.fechaLimite || '');
    setModalOpen(true);
  };

  const handleSavePlanificacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreInput.trim()) return;
    if (editingPlan) {
      await updatePlanificacion(editingPlan.id, {
        nombre: nombreInput.trim(),
        tipo: tipoInput,
        fechaLimite: fechaLimiteInput || undefined,
      });
      notify('Planificación actualizada');
    } else {
      const id = await addPlanificacion(
        nombreInput.trim(),
        tipoInput,
        fechaLimiteInput || undefined
      );
      setSelectedPlanId(id);
      notify('Planificación creada');
    }
    setModalOpen(false);
  };

  const handleOpenInforme = () => {
    if (!activePlan) return;
    const filas = docentesActivos.map((d, idx) => {
      const reg = activePlan.entregas[d.id];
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

    setInformeData({
      tituloSeccion: seccion.nombre,
      seccionNombre: seccion.nombre,
      periodoNombre: activePlan.nombre,
      subtituloFiltro: `${activePlan.nombre} (${activePlan.tipo})${
        activePlan.fechaLimite
          ? ` · Fecha límite: ${formatFechaEcuador(activePlan.fechaLimite)}`
          : ''
      }`,
      filas,
    });
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header & Global Compliance */}
      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {seccion.descripcion}
            </p>
            {!isCoordinador && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Modo consulta: solo el Coordinador puede registrar o modificar entregas en esta sección.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              disabled={planificaciones.length === 0}
              onClick={() => setHojaFirmasOpen(true)}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              <FileSignature className="w-4 h-4" />
              Hoja de firmas
            </button>
            <button
              type="button"
              disabled={!activePlan}
              onClick={handleOpenInforme}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              <FileBarChart2 className="w-4 h-4" />
              Informe
            </button>
            {isCoordinador && (
              <button
                type="button"
                onClick={openCreateModal}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Nueva planificación
              </button>
            )}
          </div>
        </div>

        <ComplianceBar
          label="Cumplimiento general en Planificaciones"
          entregados={globalStats.entregados}
          totalEsperado={globalStats.totalEsperado}
        />
      </div>

      {planificaciones.length === 0 ? (
        <div className="p-8 sm:p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <BookOpen className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No hay planificaciones registradas
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {isCoordinador
              ? 'Cree una planificación (PCA, PUD, semanal, Conecta–Nivela–Crea o DIAC) con el botón "+" para comenzar el control por docente.'
              : 'El coordinador aún no ha creado planificaciones en esta sección.'}
          </p>
          {isCoordinador && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
            >
              <Plus className="w-4 h-4" />
              Crear primera planificación
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Planificaciones Selector: horizontal scroll on mobile, grid on sm+ */}
          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-3 px-3 sm:mx-0 sm:px-0">
            {planificaciones.map((plan) => {
              const isSelected = activePlan?.id === plan.id && vistaModo === 'lista';
              let count = 0;
              docentesActivos.forEach((d) => {
                if (plan.entregas[d.id]?.entregado) count += 1;
              });
              return (
                <div
                  key={plan.id}
                  onClick={() => {
                    setSelectedPlanId(plan.id);
                    setVistaModo('lista');
                  }}
                  className={`cursor-pointer min-w-[235px] sm:min-w-0 shrink-0 p-3.5 sm:p-4 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {plan.nombre}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {plan.tipo}
                        {plan.fechaLimite ? ` · Límite: ${formatFechaEcuador(plan.fechaLimite)}` : ''}
                      </p>
                    </div>
                    {isCoordinador && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(plan);
                          }}
                          className="p-2 -m-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          title="Editar"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPlanToDelete(plan.id);
                          }}
                          className="p-2 -m-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <ComplianceBar
                    compact
                    entregados={count}
                    totalEsperado={docentesActivos.length}
                  />
                </div>
              );
            })}
          </div>

          {/* Lista vs Matriz docentes × planificaciones */}
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setVistaModo('lista')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-lg transition-colors ${
                  vistaModo === 'lista'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                Lista activa
              </button>
              <button
                type="button"
                onClick={() => setVistaModo('matriz')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-lg transition-colors ${
                  vistaModo === 'matriz'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                Matriz docentes × planificaciones
              </button>
            </div>
          </div>

          {/* Sticky Progress Bar ("X de Y") + Pinned Search + Horizontally Scrollable Chips */}
          <div className="sticky top-14 md:static z-20 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 space-y-3 shadow-xs md:shadow-none">
            {vistaModo === 'lista' && activePlan && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {activePlan.nombre}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                      Tipo: {activePlan.tipo}
                      {activePlan.fechaLimite
                        ? ` · Fecha límite: ${formatFechaEcuador(activePlan.fechaLimite)}`
                        : ''}
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md shrink-0">
                    {activePlanStats.entregados} de {activePlanStats.totalEsperado} ({activePlanPct.pctLabel})
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, activePlanPct.pctNumber)}%`,
                      backgroundColor: getComplianceColorHex(activePlanPct.pctNumber),
                    }}
                  />
                </div>
              </>
            )}

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar docente por nombre, cédula o curso..."
                className="w-full pl-9 pr-3 py-2 min-h-[44px] sm:min-h-0 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            {/* Horizontally Scrollable Chips */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {['Todas', ...listas.jornadas].map((j) => {
                const active = jornadaFiltro === j;
                return (
                  <button
                    key={j}
                    type="button"
                    onClick={() => setJornadaFiltro(j)}
                    className={`shrink-0 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {j === 'Todas' ? 'Todas las jornadas' : j}
                  </button>
                );
              })}

              {vistaModo === 'lista' && (
                <>
                  <span className="h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0" />
                  {['Todos', 'Sin entregar', ...listas.estadosEntrega.map((e) => e.nombre)].map(
                    (est) => {
                      const active = estadoFiltro === est;
                      return (
                        <button
                          key={est}
                          type="button"
                          onClick={() => setEstadoFiltro(est)}
                          className={`shrink-0 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-full text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {est === 'Todos' ? 'Todos los estados' : est}
                        </button>
                      );
                    }
                  )}
                </>
              )}
            </div>

            {vistaModo === 'lista' && activePlan && isCoordinador && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await batchSetPlanificacion(
                      activePlan.id,
                      filteredDocentes.map((d) => d.id),
                      true
                    );
                    notify('Docentes visibles marcados como entregados');
                  }}
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Marcar todos
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await batchSetPlanificacion(
                      activePlan.id,
                      filteredDocentes.map((d) => d.id),
                      false
                    );
                    notify('Se desmarcaron los docentes visibles', 'info');
                  }}
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5" />
                  Desmarcar todos
                </button>
              </div>
            )}
          </div>

          {vistaModo === 'matriz' ? (
            /* Matrix View: Docentes × Planificaciones with sticky first column */
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto overscroll-contain-y">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <th className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 px-3 py-3 min-w-[180px] sm:min-w-[230px] border-r border-slate-200 dark:border-slate-700">
                        Docente ({filteredDocentes.length})
                      </th>
                      {planificaciones.map((plan) => (
                        <th key={plan.id} className="px-3 py-3 text-center min-w-[130px] whitespace-nowrap">
                          <div>{plan.nombre}</div>
                          <div className="text-[10px] font-normal text-slate-400">{plan.tipo}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {filteredDocentes.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 px-3 py-2.5 border-r border-slate-200 dark:border-slate-800">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[170px] sm:max-w-[220px]">
                            {doc.apellidosNombres}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {doc.jornada || 'Sin jornada'}
                          </div>
                        </td>
                        {planificaciones.map((plan) => {
                          const reg = plan.entregas[doc.id];
                          const ok = Boolean(reg?.entregado);
                          return (
                            <td key={plan.id} className="px-2 py-2 text-center">
                              <button
                                type="button"
                                disabled={!isCoordinador}
                                onClick={() =>
                                  setEntregaPlanificacion(plan.id, doc.id, { entregado: !ok })
                                }
                                className={`inline-flex items-center justify-center min-w-[44px] min-h-[40px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                                  ok
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                }`}
                                title={`${doc.apellidosNombres} · ${plan.nombre}`}
                              >
                                {ok ? (reg?.estado ? reg.estado : '✓') : '—'}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            activePlan && (
              <div className="rounded-xl md:bg-white md:dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 overflow-hidden">
                {/* Mobile Cards (< 768px) */}
                <div className="md:hidden space-y-2.5 overscroll-contain-y">
                  {filteredDocentes.map((doc) => {
                    const reg = activePlan.entregas[doc.id];
                    const entregado = Boolean(reg?.entregado);
                    return (
                      <MobileDeliveryCard
                        key={doc.id}
                        docente={doc}
                        entregado={entregado}
                        fecha={reg?.fecha}
                        observacion={reg?.observacion || ''}
                        canEdit={isCoordinador}
                        showEstado
                        estadoNombre={reg?.estado || ''}
                        estadosEntrega={listas.estadosEntrega}
                        onToggleEntregado={(next) =>
                          setEntregaPlanificacion(activePlan.id, doc.id, {
                            entregado: next,
                          })
                        }
                        onChangeEstado={(estadoNombre) =>
                          setEntregaPlanificacion(activePlan.id, doc.id, {
                            estadoNombre,
                            entregado: estadoNombre ? true : entregado,
                          })
                        }
                        onChangeObservacion={(observacion) =>
                          setEntregaPlanificacion(activePlan.id, doc.id, {
                            observacion,
                          })
                        }
                      />
                    );
                  })}
                </div>

                {/* Desktop Table (>= 768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <th className="px-3 py-3 w-12">N°</th>
                        <th className="px-3 py-3 min-w-[220px]">Docente</th>
                        <th className="px-3 py-3 w-28 text-center">Entregado</th>
                        <th className="px-3 py-3 w-48">Estado</th>
                        <th className="px-3 py-3 w-24">Fecha</th>
                        <th className="px-3 py-3 min-w-[220px]">Observación (opcional)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                      {filteredDocentes.map((doc) => {
                        const reg = activePlan.entregas[doc.id];
                        const entregado = Boolean(reg?.entregado);
                        const estadoNombre = reg?.estado || '';
                        const style = getEstadoStyleByName(estadoNombre, listas.estadosEntrega);

                        return (
                          <tr
                            key={doc.id}
                            className={`transition-colors ${
                              entregado
                                ? 'bg-emerald-50/30 dark:bg-emerald-950/15'
                                : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <td className="px-3 py-2.5 font-mono-tabular text-slate-500 dark:text-slate-400">
                              {doc.numero}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {doc.titulo ? `${doc.titulo} ` : ''}
                                {doc.apellidosNombres}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {doc.jornada || 'Sin jornada'}
                                {doc.cursos ? ` · ${doc.cursos}` : ''}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <label
                                className={`inline-flex items-center justify-center gap-2 px-2.5 py-1.5 rounded-lg ${
                                  isCoordinador
                                    ? 'cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800'
                                    : 'cursor-default opacity-80'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  disabled={!isCoordinador}
                                  checked={entregado}
                                  onChange={(e) =>
                                    setEntregaPlanificacion(activePlan.id, doc.id, {
                                      entregado: e.target.checked,
                                    })
                                  }
                                  className="w-4 h-4 rounded border-slate-300 accent-emerald-600"
                                />
                                <span
                                  className={`font-medium ${
                                    entregado
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {entregado ? 'Sí' : 'No'}
                                </span>
                              </label>
                            </td>
                            <td className="px-3 py-2.5">
                              <select
                                disabled={!isCoordinador}
                                value={estadoNombre}
                                onChange={(e) =>
                                  setEntregaPlanificacion(activePlan.id, doc.id, {
                                    estadoNombre: e.target.value,
                                    entregado: e.target.value ? true : entregado,
                                  })
                                }
                                aria-label={`Estado de ${doc.apellidosNombres}`}
                                className={`w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border disabled:opacity-75 ${
                                  estadoNombre
                                    ? `${style.bg} ${style.text} ${style.border}`
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <option value="">Sin estado / Pendiente</option>
                                {listas.estadosEntrega.map((est) => (
                                  <option key={est.id} value={est.nombre}>
                                    {est.nombre}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2.5 font-mono-tabular text-slate-700 dark:text-slate-300">
                              {reg?.fecha ? formatFechaEcuador(reg.fecha) : '—'}
                            </td>
                            <td className="px-3 py-2.5">
                              <input
                                type="text"
                                disabled={!isCoordinador}
                                value={reg?.observacion || ''}
                                onChange={(e) =>
                                  setEntregaPlanificacion(activePlan.id, doc.id, {
                                    observacion: e.target.value,
                                  })
                                }
                                placeholder={isCoordinador ? 'Observación opcional...' : '—'}
                                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-70"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}
        </>
      )}

      {/* Mobile Floating Action Button (+) */}
      {isCoordinador && (
        <button
          type="button"
          onClick={openCreateModal}
          className="md:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 w-14 h-14 rounded-full text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform"
          style={{ backgroundColor: 'var(--brand-primary)' }}
          aria-label="Nueva planificación"
          title="Nueva planificación"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Modal Nueva / Editar Planificacion (Fullscreen on mobile) */}
      {modalOpen && isCoordinador && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full h-[100dvh] md:h-auto md:max-w-md bg-white dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 rounded-none md:rounded-xl shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingPlan ? 'Editar planificación' : 'Nueva planificación'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlanificacion} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain-y">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nombre de la planificación *
                  </label>
                  <input
                    type="text"
                    required
                    value={nombreInput}
                    onChange={(e) => setNombreInput(e.target.value)}
                    placeholder="Ej. PUD Unidad 1 - Trimestre 1"
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Tipo de planificación *
                  </label>
                  <select
                    value={tipoInput}
                    onChange={(e) => setTipoInput(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {listas.tiposPlanificacion.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Fecha límite (opcional)
                  </label>
                  <input
                    type="date"
                    value={fechaLimiteInput}
                    onChange={(e) => setFechaLimiteInput(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                  />
                </div>
              </div>

              <div className="sticky bottom-0 px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
                >
                  {editingPlan ? 'Guardar cambios' : 'Crear planificación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(planToDelete)}
        title="Eliminar planificación"
        message="¿Está seguro de eliminar esta planificación y todos sus registros asociados?"
        confirmLabel="Eliminar planificación"
        onConfirm={async () => {
          if (planToDelete) {
            await deletePlanificacion(planToDelete);
            notify('Planificación eliminada', 'info');
            setPlanToDelete(null);
          }
        }}
        onCancel={() => setPlanToDelete(null)}
      />

      <InformeCumplimientoModal
        open={Boolean(informeData)}
        institucion={institucion}
        data={informeData}
        onClose={() => setInformeData(null)}
        onNotify={(msg, type) => notify(msg, type)}
      />

      <HojaFirmasPlanificacionesModal
        open={hojaFirmasOpen}
        onClose={() => setHojaFirmasOpen(false)}
        institucion={institucion}
        docentes={docentes}
        planificaciones={planificaciones}
        defaultPlanId={activePlan?.id}
        onNotify={(msg, type) => notify(msg, type)}
      />
    </div>
  );
};
