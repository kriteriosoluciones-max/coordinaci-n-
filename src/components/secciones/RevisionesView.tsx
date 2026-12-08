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
  FileCheck2,
  X,
  Table2,
  ListChecks,
  CheckSquare,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import { Docente, RevisionDocItem, SeccionConfig } from '../../types';
import { formatFechaEcuador } from '../../utils/dateUtils';
import {
  formatPct,
  getComplianceColorHex,
  getEstadoStyleByName,
} from '../../utils/statusStyles';
import { ComplianceBar } from '../ComplianceBar';
import { ConfirmModal } from '../ConfirmModal';
import {
  InformeCumplimientoData,
  InformeCumplimientoModal,
} from '../InformeCumplimiento';
import { HojaFirmasRevisionModal } from './HojaFirmasRevisionModal';
import { MobileDeliveryCard } from './MobileDeliveryCard';

interface RevisionesViewProps {
  seccion: SeccionConfig;
}

export const RevisionesView: React.FC<RevisionesViewProps> = ({ seccion }) => {
  const {
    state,
    isCoordinador,
    canEditRevision,
    addRevision,
    updateRevision,
    deleteRevision,
    setEntregaRevision,
    batchSetRevision,
    notify,
  } = useAppStore();

  const { docentes, areasConocimiento, revisiones, listas, institucion } = state;

  const docentesActivos = useMemo(
    () => docentes.filter((d) => !d.esAutoridad && d.estado === 'Activo'),
    [docentes]
  );

  const docMap = useMemo(() => new Map(docentes.map((d) => [d.id, d])), [docentes]);
  const areaMap = useMemo(
    () => new Map(areasConocimiento.map((a) => [a.id, a])),
    [areasConocimiento]
  );

  const [selectedRevId, setSelectedRevId] = useState<string>(revisiones[0]?.id || '');
  const [vistaModo, setVistaModo] = useState<'lista' | 'matriz'>('lista');
  const [search, setSearch] = useState('');
  const [jornadaFiltro, setJornadaFiltro] = useState('Todas');
  const [estadoFiltro, setEstadoFiltro] = useState('Todos');
  const [expandedCriteriosDocId, setExpandedCriteriosDocId] = useState<string | null>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRev, setEditingRev] = useState<RevisionDocItem | null>(null);
  const [nombreInput, setNombreInput] = useState('');
  const [tipoInput, setTipoInput] = useState(
    listas.tiposRevision?.[0] || 'Revisión de Planificación'
  );
  const [alcanceInput, setAlcanceInput] = useState<'todos' | 'area'>('todos');
  const [areaIdInput, setAreaIdInput] = useState(areasConocimiento[0]?.id || '');
  const [fechaLimiteInput, setFechaLimiteInput] = useState('');
  const [descripcionInput, setDescripcionInput] = useState('');
  const [criteriosInput, setCriteriosInput] = useState<string[]>([]);
  const [newCriterioText, setNewCriterioText] = useState('');

  const [revToDelete, setRevToDelete] = useState<string | null>(null);
  const [informeData, setInformeData] = useState<InformeCumplimientoData | null>(null);
  const [hojaFirmasOpen, setHojaFirmasOpen] = useState(false);

  const activeRev = useMemo(
    () => revisiones.find((r) => r.id === selectedRevId) || revisiones[0] || null,
    [revisiones, selectedRevId]
  );

  const getTargetDocentesForRev = (rev: RevisionDocItem): Docente[] => {
    if (rev.alcance === 'area' && rev.areaId) {
      const area = areaMap.get(rev.areaId);
      if (!area) return [];
      const setIds = new Set(area.participantesIds);
      return docentesActivos.filter((d) => setIds.has(d.id));
    }
    return docentesActivos;
  };

  const globalStats = useMemo(() => {
    let totalEsperado = 0;
    let entregados = 0;
    revisiones.forEach((rev) => {
      const targets = getTargetDocentesForRev(rev);
      totalEsperado += targets.length;
      targets.forEach((d) => {
        if (rev.entregas[d.id]?.entregado) entregados += 1;
      });
    });
    return { entregados, totalEsperado };
  }, [revisiones, docentesActivos, areaMap]);

  const activeTargetDocentes = useMemo(
    () => (activeRev ? getTargetDocentesForRev(activeRev) : docentesActivos),
    [activeRev, docentesActivos, areaMap]
  );

  const activeRevStats = useMemo(() => {
    if (!activeRev) return { entregados: 0, totalEsperado: 0 };
    let entregados = 0;
    activeTargetDocentes.forEach((d) => {
      if (activeRev.entregas[d.id]?.entregado) entregados += 1;
    });
    return { entregados, totalEsperado: activeTargetDocentes.length };
  }, [activeRev, activeTargetDocentes]);

  const activeRevPct = formatPct(
    activeRevStats.entregados,
    activeRevStats.totalEsperado
  );

  const canEditActive = useMemo(
    () => (activeRev ? canEditRevision(activeRev) : false),
    [activeRev, canEditRevision]
  );

  const filteredDocentes = useMemo(() => {
    const baseList = vistaModo === 'matriz' ? docentesActivos : activeTargetDocentes;
    const q = search.trim().toLowerCase();
    return baseList.filter((d) => {
      if (q) {
        const hit =
          d.apellidosNombres.toLowerCase().includes(q) ||
          d.cedula.includes(q) ||
          d.cursos.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (jornadaFiltro !== 'Todas' && d.jornada !== jornadaFiltro) return false;
      if (vistaModo === 'lista' && estadoFiltro !== 'Todos' && activeRev) {
        const reg = activeRev.entregas[d.id];
        if (estadoFiltro === 'Sin entregar') {
          if (reg?.entregado) return false;
        } else if (reg?.estado !== estadoFiltro) {
          return false;
        }
      }
      return true;
    });
  }, [
    vistaModo,
    docentesActivos,
    activeTargetDocentes,
    search,
    jornadaFiltro,
    estadoFiltro,
    activeRev,
  ]);

  const openCreateModal = () => {
    setEditingRev(null);
    setNombreInput('');
    setTipoInput(listas.tiposRevision?.[0] || 'Revisión de Planificación');
    setAlcanceInput('todos');
    setAreaIdInput(areasConocimiento[0]?.id || '');
    setFechaLimiteInput('');
    setDescripcionInput('');
    setCriteriosInput([]);
    setNewCriterioText('');
    setModalOpen(true);
  };

  const openEditModal = (rev: RevisionDocItem) => {
    setEditingRev(rev);
    setNombreInput(rev.nombre);
    setTipoInput(rev.tipo);
    setAlcanceInput(rev.alcance || 'todos');
    setAreaIdInput(rev.areaId || areasConocimiento[0]?.id || '');
    setFechaLimiteInput(rev.fechaLimite || '');
    setDescripcionInput(rev.descripcion || '');
    setCriteriosInput(rev.criterios ? [...rev.criterios] : []);
    setNewCriterioText('');
    setModalOpen(true);
  };

  const handleAddCriterio = () => {
    const clean = newCriterioText.trim();
    if (!clean) return;
    if (!criteriosInput.includes(clean)) {
      setCriteriosInput((prev) => [...prev, clean]);
    }
    setNewCriterioText('');
  };

  const handleSaveRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreInput.trim()) return;
    if (alcanceInput === 'area' && !areaIdInput) {
      notify('Seleccione un área de conocimiento para este alcance', 'error');
      return;
    }

    const pendingCriterios = newCriterioText.trim()
      ? Array.from(new Set([...criteriosInput, newCriterioText.trim()]))
      : criteriosInput;

    if (editingRev) {
      await updateRevision(editingRev.id, {
        nombre: nombreInput.trim(),
        tipo: tipoInput,
        alcance: alcanceInput,
        areaId: alcanceInput === 'area' ? areaIdInput : undefined,
        descripcion: descripcionInput.trim(),
        criterios: pendingCriterios,
        fechaLimite: fechaLimiteInput || undefined,
      });
      notify('Documento de revisión actualizado');
    } else {
      const id = await addRevision({
        nombre: nombreInput.trim(),
        tipo: tipoInput,
        alcance: alcanceInput,
        areaId: alcanceInput === 'area' ? areaIdInput : undefined,
        descripcion: descripcionInput.trim(),
        criterios: pendingCriterios,
        fechaLimite: fechaLimiteInput || undefined,
      });
      setSelectedRevId(id);
      notify('Documento de revisión creado');
    }
    setModalOpen(false);
  };

  const handleOpenInforme = () => {
    if (!activeRev) return;
    const area = activeRev.areaId ? areaMap.get(activeRev.areaId) : undefined;
    const jefe = area?.jefeAreaId ? docMap.get(area.jefeAreaId) : undefined;
    const jefeNombre = jefe
      ? `${jefe.titulo ? jefe.titulo + ' ' : ''}${jefe.apellidosNombres}`
      : undefined;

    const filas = activeTargetDocentes.map((d, idx) => {
      const reg = activeRev.entregas[d.id];
      const entrego = Boolean(reg?.entregado);
      return {
        numero: idx + 1,
        docente: d,
        entrego,
        estado: reg?.estado || (entrego ? 'Aprobado' : 'Pendiente'),
        fechaEntrega: reg?.fecha || '',
        observacion: reg?.observacion || '',
      };
    });

    setInformeData({
      tituloSeccion: seccion.nombre,
      seccionNombre: seccion.nombre,
      periodoNombre: activeRev.nombre,
      subtituloFiltro: `${activeRev.nombre} (${activeRev.tipo})${
        area ? ` · Área: ${area.nombre}` : ''
      }${
        activeRev.fechaLimite
          ? ` · Fecha límite: ${formatFechaEcuador(activeRev.fechaLimite)}`
          : ''
      }`,
      filas,
      jefeAreaNombre: jefeNombre,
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
                Los Jefes de Área pueden registrar revisiones únicamente en documentos asignados a su área; las demás revisiones son de consulta.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              disabled={revisiones.length === 0}
              onClick={() => setHojaFirmasOpen(true)}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              <FileSignature className="w-4 h-4" />
              Hoja de revisión
            </button>
            <button
              type="button"
              disabled={!activeRev}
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
                Nuevo documento de revisión
              </button>
            )}
          </div>
        </div>

        <ComplianceBar
          label="Cumplimiento general en Revisión de Documentos"
          entregados={globalStats.entregados}
          totalEsperado={globalStats.totalEsperado}
        />
      </div>

      {revisiones.length === 0 ? (
        <div className="p-8 sm:p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <FileCheck2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No hay documentos de revisión creados
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {isCoordinador
              ? 'Cree un documento de revisión (portafolios, planificaciones, evaluaciones o guías) con criterios de verificación para llevar el control por docente o por área.'
              : 'El coordinador aún no ha creado documentos de revisión en esta sección.'}
          </p>
          {isCoordinador && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
            >
              <Plus className="w-4 h-4" />
              Crear primer documento de revisión
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Revisiones Selector */}
          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-3 px-3 sm:mx-0 sm:px-0">
            {revisiones.map((rev) => {
              const isSelected = activeRev?.id === rev.id && vistaModo === 'lista';
              const targets = getTargetDocentesForRev(rev);
              let count = 0;
              targets.forEach((d) => {
                if (rev.entregas[d.id]?.entregado) count += 1;
              });
              const areaNombre = rev.areaId ? areaMap.get(rev.areaId)?.nombre : undefined;

              return (
                <div
                  key={rev.id}
                  onClick={() => {
                    setSelectedRevId(rev.id);
                    setVistaModo('lista');
                    setExpandedCriteriosDocId(null);
                  }}
                  className={`cursor-pointer min-w-[245px] sm:min-w-0 shrink-0 p-3.5 sm:p-4 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {rev.nombre}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {rev.tipo}
                        {rev.alcance === 'area' && areaNombre
                          ? ` · Área: ${areaNombre}`
                          : ' · Todos los docentes'}
                      </p>
                      {(rev.fechaLimite || (rev.criterios && rev.criterios.length > 0)) && (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                          {rev.fechaLimite
                            ? `Límite: ${formatFechaEcuador(rev.fechaLimite)}`
                            : ''}
                          {rev.fechaLimite && rev.criterios && rev.criterios.length > 0
                            ? ' · '
                            : ''}
                          {rev.criterios && rev.criterios.length > 0
                            ? `${rev.criterios.length} criterio(s)`
                            : ''}
                        </p>
                      )}
                    </div>
                    {isCoordinador && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(rev);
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
                            setRevToDelete(rev.id);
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
                    totalEsperado={targets.length}
                  />
                </div>
              );
            })}
          </div>

          {/* Lista vs Matriz */}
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
                Matriz docentes × revisiones
              </button>
            </div>
          </div>

          {/* Sticky Progress Bar + Search + Chips */}
          <div className="sticky top-14 md:static z-20 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 space-y-3 shadow-xs md:shadow-none">
            {vistaModo === 'lista' && activeRev && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {activeRev.nombre}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                      {activeRev.tipo}
                      {activeRev.alcance === 'area' && activeRev.areaId
                        ? ` · Área: ${areaMap.get(activeRev.areaId)?.nombre || 'Área'}`
                        : ' · Todos los docentes'}
                      {activeRev.fechaLimite
                        ? ` · Fecha límite: ${formatFechaEcuador(activeRev.fechaLimite)}`
                        : ''}
                    </p>
                    {activeRev.descripcion && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                        {activeRev.descripcion}
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md shrink-0">
                    {activeRevStats.entregados} de {activeRevStats.totalEsperado} (
                    {activeRevPct.pctLabel})
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, activeRevPct.pctNumber)}%`,
                      backgroundColor: getComplianceColorHex(activeRevPct.pctNumber),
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

            {vistaModo === 'lista' && activeRev && canEditActive && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await batchSetRevision(
                      activeRev.id,
                      filteredDocentes.map((d) => d.id),
                      true
                    );
                    notify('Docentes visibles marcados como revisados');
                  }}
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Marcar todos
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await batchSetRevision(
                      activeRev.id,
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
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto overscroll-contain-y">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <th className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 px-3 py-3 min-w-[180px] sm:min-w-[230px] border-r border-slate-200 dark:border-slate-700">
                        Docente ({filteredDocentes.length})
                      </th>
                      {revisiones.map((rev) => (
                        <th
                          key={rev.id}
                          className="px-3 py-3 text-center min-w-[135px] whitespace-nowrap"
                        >
                          <div>{rev.nombre}</div>
                          <div className="text-[10px] font-normal text-slate-400">
                            {rev.tipo}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {filteredDocentes.map((doc) => (
                      <tr
                        key={doc.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 px-3 py-2.5 border-r border-slate-200 dark:border-slate-800">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[170px] sm:max-w-[220px]">
                            {doc.apellidosNombres}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {doc.jornada || 'Sin jornada'}
                          </div>
                        </td>
                        {revisiones.map((rev) => {
                          const area = rev.areaId ? areaMap.get(rev.areaId) : undefined;
                          const applies =
                            rev.alcance !== 'area' ||
                            Boolean(area && area.participantesIds.includes(doc.id));
                          if (!applies) {
                            return (
                              <td
                                key={rev.id}
                                className="px-2 py-2 text-center text-slate-300 dark:text-slate-700"
                              >
                                N/A
                              </td>
                            );
                          }
                          const reg = rev.entregas[doc.id];
                          const ok = Boolean(reg?.entregado);
                          const editable = canEditRevision(rev);
                          return (
                            <td key={rev.id} className="px-2 py-2 text-center">
                              <button
                                type="button"
                                disabled={!editable}
                                onClick={() =>
                                  setEntregaRevision(rev.id, doc.id, {
                                    entregado: !ok,
                                  })
                                }
                                className={`inline-flex items-center justify-center min-w-[44px] min-h-[40px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                                  ok
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                }`}
                                title={`${doc.apellidosNombres} · ${rev.nombre}`}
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
            activeRev && (
              <div className="rounded-xl md:bg-white md:dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 overflow-hidden">
                {/* Mobile Cards (< 768px) */}
                <div className="md:hidden space-y-2.5 overscroll-contain-y">
                  {filteredDocentes.map((doc) => {
                    const reg = activeRev.entregas[doc.id];
                    const entregado = Boolean(reg?.entregado);
                    const criterios = activeRev.criterios || [];
                    const critMap = reg?.criteriosCumplidos || {};
                    const critDone = criterios.filter((c) => critMap[c]).length;
                    const isCritOpen = expandedCriteriosDocId === doc.id;

                    return (
                      <div key={doc.id} className="space-y-1.5">
                        <MobileDeliveryCard
                          docente={doc}
                          entregado={entregado}
                          fecha={reg?.fecha}
                          observacion={reg?.observacion || ''}
                          canEdit={canEditActive}
                          showEstado
                          estadoNombre={reg?.estado || ''}
                          estadosEntrega={listas.estadosEntrega}
                          onToggleEntregado={(next) =>
                            setEntregaRevision(activeRev.id, doc.id, {
                              entregado: next,
                            })
                          }
                          onChangeEstado={(estadoNombre) =>
                            setEntregaRevision(activeRev.id, doc.id, {
                              estadoNombre,
                              entregado: estadoNombre ? true : entregado,
                            })
                          }
                          onChangeObservacion={(observacion) =>
                            setEntregaRevision(activeRev.id, doc.id, {
                              observacion,
                            })
                          }
                        />
                        {criterios.length > 0 && (
                          <div className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCriteriosDocId(isCritOpen ? null : doc.id)
                              }
                              className="w-full flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 min-h-[36px]"
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <CheckSquare className="w-3.5 h-3.5 text-[var(--brand-primary)] dark:text-sky-400" />
                                Lista de verificación ({critDone}/{criterios.length})
                              </span>
                              {isCritOpen ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                            {isCritOpen && (
                              <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                                {criterios.map((crit) => (
                                  <label
                                    key={crit}
                                    className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 min-h-[32px]"
                                  >
                                    <input
                                      type="checkbox"
                                      disabled={!canEditActive}
                                      checked={Boolean(critMap[crit])}
                                      onChange={(e) =>
                                        setEntregaRevision(activeRev.id, doc.id, {
                                          criterioKey: crit,
                                          criterioVal: e.target.checked,
                                        })
                                      }
                                      className="w-4 h-4 rounded border-slate-300 accent-emerald-600 shrink-0"
                                    />
                                    <span>{crit}</span>
                                  </label>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= 768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <th className="px-3 py-3 w-12">N°</th>
                        <th className="px-3 py-3 min-w-[210px]">Docente</th>
                        <th className="px-3 py-3 w-28 text-center">Revisado</th>
                        {activeRev.criterios && activeRev.criterios.length > 0 && (
                          <th className="px-3 py-3 w-32 text-center">Criterios</th>
                        )}
                        <th className="px-3 py-3 w-44">Estado</th>
                        <th className="px-3 py-3 w-24">Fecha</th>
                        <th className="px-3 py-3 min-w-[200px]">Observación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                      {filteredDocentes.map((doc) => {
                        const reg = activeRev.entregas[doc.id];
                        const entregado = Boolean(reg?.entregado);
                        const estadoNombre = reg?.estado || '';
                        const style = getEstadoStyleByName(
                          estadoNombre,
                          listas.estadosEntrega
                        );
                        const criterios = activeRev.criterios || [];
                        const critMap = reg?.criteriosCumplidos || {};
                        const critDone = criterios.filter((c) => critMap[c]).length;
                        const isCritOpen = expandedCriteriosDocId === doc.id;

                        return (
                          <React.Fragment key={doc.id}>
                            <tr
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
                                    canEditActive
                                      ? 'cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800'
                                      : 'cursor-default opacity-80'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    disabled={!canEditActive}
                                    checked={entregado}
                                    onChange={(e) =>
                                      setEntregaRevision(activeRev.id, doc.id, {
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
                              {criterios.length > 0 && (
                                <td className="px-3 py-2.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedCriteriosDocId(
                                        isCritOpen ? null : doc.id
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono-tabular text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <span>
                                      {critDone}/{criterios.length}
                                    </span>
                                    {isCritOpen ? (
                                      <ChevronUp className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </td>
                              )}
                              <td className="px-3 py-2.5">
                                <select
                                  disabled={!canEditActive}
                                  value={estadoNombre}
                                  onChange={(e) =>
                                    setEntregaRevision(activeRev.id, doc.id, {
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
                                  disabled={!canEditActive}
                                  value={reg?.observacion || ''}
                                  onChange={(e) =>
                                    setEntregaRevision(activeRev.id, doc.id, {
                                      observacion: e.target.value,
                                    })
                                  }
                                  placeholder={canEditActive ? 'Observación opcional...' : '—'}
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-70"
                                />
                              </td>
                            </tr>
                            {criterios.length > 0 && isCritOpen && (
                              <tr className="bg-slate-50/70 dark:bg-slate-800/40">
                                <td colSpan={7} className="px-6 py-3">
                                  <div className="flex flex-wrap gap-4">
                                    {criterios.map((crit) => (
                                      <label
                                        key={crit}
                                        className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
                                      >
                                        <input
                                          type="checkbox"
                                          disabled={!canEditActive}
                                          checked={Boolean(critMap[crit])}
                                          onChange={(e) =>
                                            setEntregaRevision(activeRev.id, doc.id, {
                                              criterioKey: crit,
                                              criterioVal: e.target.checked,
                                            })
                                          }
                                          className="w-4 h-4 rounded border-slate-300 accent-emerald-600"
                                        />
                                        <span>{crit}</span>
                                      </label>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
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

      {/* Mobile FAB */}
      {isCoordinador && (
        <button
          type="button"
          onClick={openCreateModal}
          className="md:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 w-14 h-14 rounded-full text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform"
          style={{ backgroundColor: 'var(--brand-primary)' }}
          aria-label="Nuevo documento de revisión"
          title="Nuevo documento de revisión"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Modal Nuevo / Editar Documento de Revisión */}
      {modalOpen && isCoordinador && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full h-[100dvh] md:h-auto md:max-h-[92vh] md:max-w-lg bg-white dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 rounded-none md:rounded-xl shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingRev
                  ? 'Editar documento de revisión'
                  : 'Nuevo documento de revisión'}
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

            <form
              onSubmit={handleSaveRevision}
              className="flex-1 flex flex-col overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain-y">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nombre del documento de revisión *
                  </label>
                  <input
                    type="text"
                    required
                    value={nombreInput}
                    onChange={(e) => setNombreInput(e.target.value)}
                    placeholder="Ej. Revisión de Portafolios Primer Trimestre"
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Tipo de revisión *
                    </label>
                    <select
                      value={tipoInput}
                      onChange={(e) => setTipoInput(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      {(listas.tiposRevision || []).map((t) => (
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

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Alcance de la revisión
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
                      <input
                        type="radio"
                        name="revAlcance"
                        checked={alcanceInput === 'todos'}
                        onChange={() => setAlcanceInput('todos')}
                        className="accent-[var(--brand-primary)]"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        Todos los docentes
                      </span>
                    </label>
                    <label className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
                      <input
                        type="radio"
                        name="revAlcance"
                        checked={alcanceInput === 'area'}
                        onChange={() => setAlcanceInput('area')}
                        className="accent-[var(--brand-primary)]"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        Un área específica
                      </span>
                    </label>
                  </div>
                </div>

                {alcanceInput === 'area' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Área de conocimiento *
                    </label>
                    <select
                      value={areaIdInput}
                      onChange={(e) => setAreaIdInput(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Indicaciones o descripción (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={descripcionInput}
                    onChange={(e) => setDescripcionInput(e.target.value)}
                    placeholder="Ej. Verificar firmas, rúbricas y planificación actualizada..."
                    className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Criterios / aspectos a revisar (opcional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCriterioText}
                      onChange={(e) => setNewCriterioText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCriterio();
                        }
                      }}
                      placeholder="Ej. Datos informativos completos"
                      className="flex-1 min-h-[42px] px-3 py-1.5 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={handleAddCriterio}
                      className="px-3 py-1.5 min-h-[42px] text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                    >
                      Agregar
                    </button>
                  </div>
                  {criteriosInput.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {criteriosInput.map((c, idx) => (
                        <div
                          key={`${c}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200"
                        >
                          <span className="truncate">{c}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCriteriosInput((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="p-1 text-slate-400 hover:text-rose-600"
                            aria-label={`Quitar ${c}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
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
                  {editingRev ? 'Guardar cambios' : 'Crear revisión'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(revToDelete)}
        title="Eliminar documento de revisión"
        message="¿Está seguro de eliminar este documento de revisión y todos sus registros asociados?"
        confirmLabel="Eliminar revisión"
        onConfirm={async () => {
          if (revToDelete) {
            await deleteRevision(revToDelete);
            notify('Documento de revisión eliminado', 'info');
            setRevToDelete(null);
          }
        }}
        onCancel={() => setRevToDelete(null)}
      />

      <InformeCumplimientoModal
        open={Boolean(informeData)}
        institucion={institucion}
        data={informeData}
        onClose={() => setInformeData(null)}
        onNotify={(msg, type) => notify(msg, type)}
      />

      <HojaFirmasRevisionModal
        open={hojaFirmasOpen}
        onClose={() => setHojaFirmasOpen(false)}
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
