import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  CheckCheck,
  Square,
  Trash2,
  Pencil,
  FileBarChart2,
  Award,
  Layers,
  Users,
  Globe,
  ListChecks,
  ArrowRight,
  X,
  FileSignature,
  FileCheck2,
  Download,
  Loader2,
} from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import {
  ActaEntregaRecepcion,
  AreaConocimiento,
  EvaluacionAreaItem,
  SeccionConfig,
} from '../../types';
import { formatFechaEcuador } from '../../utils/dateUtils';
import { generateActaEntregaPdf } from '../../utils/actasExport';
import {
  formatPct,
  getComplianceColorHex,
  getComplianceTextClass,
  getEstadoStyleByName,
} from '../../utils/statusStyles';
import { ComplianceBar } from '../ComplianceBar';
import { ConfirmModal } from '../ConfirmModal';
import {
  InformeAreaBloque,
  InformeCumplimientoData,
  InformeCumplimientoModal,
} from '../InformeCumplimiento';
import { ActaEntregaModal } from './ActaEntregaModal';
import { HojaFirmasModal } from './HojaFirmasModal';
import { MobileDeliveryCard } from './MobileDeliveryCard';

interface EvaluacionesAreaViewProps {
  seccion: SeccionConfig;
}

const AREA_COLORS = [
  '#1e3a8a',
  '#0f766e',
  '#b45309',
  '#be123c',
  '#6d28d9',
  '#0369a1',
  '#15803d',
  '#475569',
];

export const EvaluacionesAreaView: React.FC<EvaluacionesAreaViewProps> = ({ seccion }) => {
  const {
    state,
    isCoordinador,
    canEditArea,
    addAreaConocimiento,
    updateAreaConocimiento,
    deleteAreaConocimiento,
    createEvaluacionesBatch,
    updateEvaluacionArea,
    updateEvaluacionGrupo,
    deleteEvaluacionArea,
    deleteEvaluacionGrupo,
    addExistingGruposToArea,
    setEntregaEvaluacion,
    batchSetEvaluacion,
    createActa,
    deleteActa,
    notify,
  } = useAppStore();

  const {
    docentes,
    areasConocimiento,
    evaluacionesArea,
    actas,
    listas,
    institucion,
  } = state;

  const docentesActivos = useMemo(
    () => docentes.filter((d) => !d.esAutoridad && d.estado === 'Activo'),
    [docentes]
  );

  const [viewMode, setViewMode] = useState<'por_area' | 'por_evaluacion' | 'actas'>('por_area');
  const [selectedAreaId, setSelectedAreaId] = useState<string>(
    areasConocimiento[0]?.id || ''
  );
  const [selectedEvalId, setSelectedEvalId] = useState<string>('');
  const [selectedGrupoId, setSelectedGrupoId] = useState<string>('');
  const [searchPart, setSearchPart] = useState('');
  const [searchActas, setSearchActas] = useState('');

  // Modal Area de conocimiento
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<AreaConocimiento | null>(null);
  const [areaNombre, setAreaNombre] = useState('');
  const [areaColor, setAreaColor] = useState(AREA_COLORS[0]);
  const [jefeAreaId, setJefeAreaId] = useState('');
  const [participantesIds, setParticipantesIds] = useState<string[]>([]);
  const [modalDocSearch, setModalDocSearch] = useState('');

  // Modal Evaluacion (individual o general)
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [editingEval, setEditingEval] = useState<EvaluacionAreaItem | null>(null);
  const [evalNombre, setEvalNombre] = useState('');
  const [evalTipo, setEvalTipo] = useState(listas.tiposEvaluacion[0] || 'Diagnóstica');
  const [evalFechaLimite, setEvalFechaLimite] = useState('');
  const [applyScope, setApplyScope] = useState<'single' | 'all' | 'selected'>('single');
  const [selectedScopeAreaIds, setSelectedScopeAreaIds] = useState<string[]>([]);
  const [editScopeChoice, setEditScopeChoice] = useState<'single' | 'group'>('group');
  const [savingEval, setSavingEval] = useState(false);

  // Modal Agregar evaluaciones generales existentes a un área
  const [attachModalOpen, setAttachModalOpen] = useState(false);
  const [attachSelectedGrupoIds, setAttachSelectedGrupoIds] = useState<string[]>([]);
  const [attachingGrupos, setAttachingGrupos] = useState(false);

  const [areaToDelete, setAreaToDelete] = useState<AreaConocimiento | null>(null);
  const [evalToDelete, setEvalToDelete] = useState<EvaluacionAreaItem | null>(null);
  const [deletingEval, setDeletingEval] = useState(false);
  const [informeData, setInformeData] = useState<InformeCumplimientoData | null>(null);
  const [actaModalOpen, setActaModalOpen] = useState(false);
  const [hojaFirmasModalOpen, setHojaFirmasModalOpen] = useState(false);
  const [actaToDelete, setActaToDelete] = useState<ActaEntregaRecepcion | null>(null);
  const [downloadingActaId, setDownloadingActaId] = useState<string | null>(null);
  const [fabMenuOpen, setFabMenuOpen] = useState(false);

  const activeArea = useMemo(
    () =>
      areasConocimiento.find((a) => a.id === selectedAreaId) ||
      areasConocimiento[0] ||
      null,
    [areasConocimiento, selectedAreaId]
  );

  const canEditSelectedArea = useMemo(
    () => (activeArea ? canEditArea(activeArea) : false),
    [activeArea, canEditArea]
  );

  const evalsDeArea = useMemo(
    () =>
      activeArea
        ? evaluacionesArea.filter((ev) => ev.areaId === activeArea.id)
        : [],
    [evaluacionesArea, activeArea]
  );

  const activeEval = useMemo(
    () =>
      evalsDeArea.find((ev) => ev.id === selectedEvalId) ||
      evalsDeArea[0] ||
      null,
    [evalsDeArea, selectedEvalId]
  );

  const docMap = useMemo(() => new Map(docentes.map((d) => [d.id, d])), [docentes]);

  // Compliance stats per Area and Global
  const getAreaStats = (area: AreaConocimiento) => {
    const evs = evaluacionesArea.filter((ev) => ev.areaId === area.id);
    const participants = area.participantesIds.filter((pid) => docMap.has(pid));
    const totalEsperado = evs.length * participants.length;
    let entregados = 0;
    evs.forEach((ev) => {
      participants.forEach((pid) => {
        if (ev.entregas[pid]?.entregado) entregados += 1;
      });
    });
    return { entregados, totalEsperado, evalCount: evs.length, partCount: participants.length };
  };

  const globalStats = useMemo(() => {
    let entregados = 0;
    let totalEsperado = 0;
    areasConocimiento.forEach((area) => {
      const st = getAreaStats(area);
      entregados += st.entregados;
      totalEsperado += st.totalEsperado;
    });
    return { entregados, totalEsperado };
  }, [areasConocimiento, evaluacionesArea, docMap]);

  const participantesArea = useMemo(() => {
    if (!activeArea) return [];
    const q = searchPart.trim().toLowerCase();
    return activeArea.participantesIds
      .map((id) => docMap.get(id))
      .filter((d): d is NonNullable<typeof d> => Boolean(d))
      .sort((a, b) => {
        if (a.id === activeArea.jefeAreaId) return -1;
        if (b.id === activeArea.jefeAreaId) return 1;
        return a.numero - b.numero;
      })
      .filter((d) => {
        if (!q) return true;
        return (
          d.apellidosNombres.toLowerCase().includes(q) ||
          d.cedula.includes(q) ||
          d.cursos.toLowerCase().includes(q)
        );
      });
  }, [activeArea, docMap, searchPart]);

  const getEvalStats = (ev: EvaluacionAreaItem, area: AreaConocimiento) => {
    const participants = area.participantesIds.filter((pid) => docMap.has(pid));
    let entregados = 0;
    participants.forEach((pid) => {
      if (ev.entregas[pid]?.entregado) entregados += 1;
    });
    return { entregados, totalEsperado: participants.length };
  };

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

  const activeGeneralGroup = useMemo(
    () =>
      generalGroups.find((g) => g.grupoId === selectedGrupoId) ||
      generalGroups[0] ||
      null,
    [generalGroups, selectedGrupoId]
  );

  const missingGruposForActiveArea = useMemo(() => {
    if (!activeArea) return [];
    const existing = new Set(
      evalsDeArea.filter((ev) => ev.grupoId).map((ev) => ev.grupoId as string)
    );
    return generalGroups.filter((g) => !existing.has(g.grupoId));
  }, [activeArea, evalsDeArea, generalGroups]);

  const generalEvalRows = useMemo(() => {
    if (!activeGeneralGroup) return [];
    return activeGeneralGroup.items
      .map((ev) => {
        const area = areaMap.get(ev.areaId);
        if (!area) return null;
        const st = getEvalStats(ev, area);
        const jefe = area.jefeAreaId ? docMap.get(area.jefeAreaId) : undefined;
        const jefeNombre = jefe
          ? `${jefe.titulo ? jefe.titulo + ' ' : ''}${jefe.apellidosNombres}`
          : 'Sin asignar';
        return {
          evaluacion: ev,
          area,
          jefeNombre,
          participantesCount: st.totalEsperado,
          entregaronCount: st.entregados,
          pendientesCount: Math.max(0, st.totalEsperado - st.entregados),
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      .sort((a, b) => a.area.nombre.localeCompare(b.area.nombre, 'es'));
  }, [activeGeneralGroup, areaMap, docMap]);

  const generalEvalTotals = useMemo(() => {
    let participantes = 0;
    let entregaron = 0;
    generalEvalRows.forEach((r) => {
      participantes += r.participantesCount;
      entregaron += r.entregaronCount;
    });
    return {
      participantes,
      entregaron,
      pendientes: Math.max(0, participantes - entregaron),
    };
  }, [generalEvalRows]);

  // Modal Handlers
  const openCreateAreaModal = () => {
    setEditingArea(null);
    setAreaNombre('');
    setAreaColor(AREA_COLORS[areasConocimiento.length % AREA_COLORS.length]);
    setJefeAreaId('');
    setParticipantesIds([]);
    setModalDocSearch('');
    setAreaModalOpen(true);
  };

  const openEditAreaModal = (area: AreaConocimiento) => {
    setEditingArea(area);
    setAreaNombre(area.nombre);
    setAreaColor(area.color);
    setJefeAreaId(area.jefeAreaId);
    setParticipantesIds([...area.participantesIds]);
    setModalDocSearch('');
    setAreaModalOpen(true);
  };

  const handleSaveArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!areaNombre.trim()) return;
    if (editingArea) {
      await updateAreaConocimiento(editingArea.id, {
        nombre: areaNombre.trim(),
        color: areaColor,
        jefeAreaId,
        participantesIds,
      });
      notify('Área de conocimiento actualizada');
    } else {
      const id = await addAreaConocimiento({
        nombre: areaNombre.trim(),
        color: areaColor,
        jefeAreaId,
        participantesIds,
      });
      setSelectedAreaId(id);
      notify('Área de conocimiento creada');
    }
    setAreaModalOpen(false);
  };

  const toggleParticipanteInModal = (docId: string) => {
    setParticipantesIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const openCreateEvalModal = (mode: 'area' | 'general' = 'area') => {
    setEditingEval(null);
    setEvalNombre('');
    setEvalTipo(listas.tiposEvaluacion[0] || 'Diagnóstica');
    setEvalFechaLimite('');
    if (mode === 'general' || !activeArea) {
      setApplyScope('all');
      setSelectedScopeAreaIds(areasConocimiento.map((a) => a.id));
    } else {
      setApplyScope('single');
      setSelectedScopeAreaIds([activeArea.id]);
    }
    setEvalModalOpen(true);
  };

  const openEditEvalModal = (ev: EvaluacionAreaItem) => {
    setEditingEval(ev);
    setEvalNombre(ev.nombre);
    setEvalTipo(ev.tipo);
    setEvalFechaLimite(ev.fechaLimite || '');
    setEditScopeChoice(ev.grupoId ? 'group' : 'single');
    setEvalModalOpen(true);
  };

  const toggleScopeAreaId = (areaId: string) => {
    setSelectedScopeAreaIds((prev) =>
      prev.includes(areaId) ? prev.filter((id) => id !== areaId) : [...prev, areaId]
    );
  };

  const handleSaveEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalNombre.trim() || savingEval) return;

    setSavingEval(true);
    try {
      if (editingEval) {
        const patch = {
          nombre: evalNombre.trim(),
          tipo: evalTipo,
          fechaLimite: evalFechaLimite || undefined,
        };
        if (editingEval.grupoId && editScopeChoice === 'group') {
          await updateEvaluacionGrupo(editingEval.grupoId, patch);
          notify('Evaluación actualizada en todas las áreas del grupo');
        } else {
          await updateEvaluacionArea(editingEval.id, patch);
          notify('Evaluación actualizada en esta área');
        }
        setEvalModalOpen(false);
        return;
      }

      let targetAreaIds: string[] = [];
      if (applyScope === 'single') {
        if (!activeArea) return;
        targetAreaIds = [activeArea.id];
      } else if (applyScope === 'all') {
        targetAreaIds = areasConocimiento.map((a) => a.id);
      } else {
        targetAreaIds = selectedScopeAreaIds.filter((id) => areaMap.has(id));
      }

      if (targetAreaIds.length === 0) {
        notify('Seleccione al menos un área de conocimiento', 'error');
        return;
      }

      const isGeneral = applyScope !== 'single';
      const result = await createEvaluacionesBatch({
        areaIds: targetAreaIds,
        nombre: evalNombre.trim(),
        tipo: evalTipo,
        fechaLimite: evalFechaLimite || undefined,
        isGeneral,
      });

      if (result.grupoId && viewMode === 'por_evaluacion') {
        setSelectedGrupoId(result.grupoId);
      } else if (activeArea) {
        const idxInTarget = targetAreaIds.indexOf(activeArea.id);
        if (idxInTarget >= 0 && result.createdIds[idxInTarget]) {
          setSelectedEvalId(result.createdIds[idxInTarget]);
        }
      }

      notify(
        targetAreaIds.length > 1
          ? `Evaluación replicada en ${targetAreaIds.length} áreas`
          : isGeneral
          ? 'Evaluación general creada'
          : 'Evaluación creada en el área'
      );
      setEvalModalOpen(false);
    } finally {
      setSavingEval(false);
    }
  };

  const openAttachModal = () => {
    setAttachSelectedGrupoIds(missingGruposForActiveArea.map((g) => g.grupoId));
    setAttachModalOpen(true);
  };

  const handleAttachMissingGrupos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeArea || attachSelectedGrupoIds.length === 0 || attachingGrupos) return;
    setAttachingGrupos(true);
    try {
      const addedCount = await addExistingGruposToArea(
        activeArea.id,
        attachSelectedGrupoIds
      );
      notify(
        addedCount > 0
          ? `Se agregaron ${addedCount} evaluación(es) general(es) al área`
          : 'No había evaluaciones nuevas por agregar',
        addedCount > 0 ? 'success' : 'info'
      );
      setAttachModalOpen(false);
    } finally {
      setAttachingGrupos(false);
    }
  };

  const handleOpenInformeArea = () => {
    if (!activeArea || !activeEval) return;
    const allParticipants = activeArea.participantesIds
      .map((id) => docMap.get(id))
      .filter((d): d is NonNullable<typeof d> => Boolean(d));

    const jefe = activeArea.jefeAreaId ? docMap.get(activeArea.jefeAreaId) : undefined;
    const jefeNombre = jefe
      ? `${jefe.titulo ? jefe.titulo + ' ' : ''}${jefe.apellidosNombres}`
      : undefined;

    const filas = allParticipants.map((d, idx) => {
      const reg = activeEval.entregas[d.id];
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
      tituloSeccion: `${seccion.nombre} (${activeArea.nombre})`,
      seccionNombre: seccion.nombre,
      periodoNombre: `${activeArea.nombre}-${activeEval.nombre}`,
      subtituloFiltro: `Evaluación: ${activeEval.nombre} (${activeEval.tipo})${
        activeEval.fechaLimite
          ? ` · Fecha límite: ${formatFechaEcuador(activeEval.fechaLimite)}`
          : ''
      }`,
      filas,
      jefeAreaNombre: jefeNombre,
    });
  };

  const handleOpenInformeGeneral = () => {
    if (!activeGeneralGroup || generalEvalRows.length === 0) return;

    const areasSecciones: InformeAreaBloque[] = generalEvalRows.map((row) => {
      const allParticipants = row.area.participantesIds
        .map((id) => docMap.get(id))
        .filter((d): d is NonNullable<typeof d> => Boolean(d));

      const jefe = row.area.jefeAreaId ? docMap.get(row.area.jefeAreaId) : undefined;
      const jefeNombre = jefe
        ? `${jefe.titulo ? jefe.titulo + ' ' : ''}${jefe.apellidosNombres}`
        : undefined;

      const filas = allParticipants.map((d, idx) => {
        const reg = row.evaluacion.entregas[d.id];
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
        areaId: row.area.id,
        areaNombre: row.area.nombre,
        areaColor: row.area.color,
        jefeAreaNombre: jefeNombre,
        filas,
      };
    });

    setInformeData({
      tituloSeccion: `${seccion.nombre} — Evaluación General`,
      seccionNombre: seccion.nombre,
      periodoNombre: `${activeGeneralGroup.nombre}-General`,
      subtituloFiltro: `Evaluación: ${activeGeneralGroup.nombre} (${activeGeneralGroup.tipo})${
        activeGeneralGroup.fechaLimite
          ? ` · Fecha límite: ${formatFechaEcuador(activeGeneralGroup.fechaLimite)}`
          : ''
      } · ${areasSecciones.length} área(s)`,
      filas: [],
      areasSecciones,
    });
  };

  const modalDocentesFiltered = useMemo(() => {
    const q = modalDocSearch.trim().toLowerCase();
    return docentesActivos.filter(
      (d) =>
        !q ||
        d.apellidosNombres.toLowerCase().includes(q) ||
        d.cedula.includes(q)
    );
  }, [docentesActivos, modalDocSearch]);

  const jefeDocente = activeArea?.jefeAreaId ? docMap.get(activeArea.jefeAreaId) : undefined;

  const evalToDeleteGroupCount = useMemo(() => {
    if (!evalToDelete?.grupoId) return 0;
    return evaluacionesArea.filter((ev) => ev.grupoId === evalToDelete.grupoId).length;
  }, [evalToDelete, evaluacionesArea]);

  const editingEvalGroupCount = useMemo(() => {
    if (!editingEval?.grupoId) return 0;
    return evaluacionesArea.filter((ev) => ev.grupoId === editingEval.grupoId).length;
  }, [editingEval, evaluacionesArea]);

  const defaultDocTarget = useMemo(() => {
    if (viewMode === 'por_evaluacion' && activeGeneralGroup) {
      return `grupo:${activeGeneralGroup.grupoId}`;
    }
    if (activeEval) {
      return activeEval.grupoId ? `grupo:${activeEval.grupoId}` : `eval:${activeEval.id}`;
    }
    if (activeGeneralGroup) return `grupo:${activeGeneralGroup.grupoId}`;
    return undefined;
  }, [viewMode, activeGeneralGroup, activeEval]);

  const actasFiltradas = useMemo(() => {
    const q = searchActas.trim().toLowerCase();
    if (!q) return actas;
    return actas.filter(
      (a) =>
        a.numero.toLowerCase().includes(q) ||
        a.evaluacionNombre.toLowerCase().includes(q) ||
        a.recibe.nombres.toLowerCase().includes(q) ||
        a.recibe.cedula.toLowerCase().includes(q) ||
        a.recibe.cursoParalelo.toLowerCase().includes(q)
    );
  }, [actas, searchActas]);

  const handleRedownloadActa = async (acta: ActaEntregaRecepcion) => {
    if (downloadingActaId) return;
    setDownloadingActaId(acta.id);
    try {
      const filename = await generateActaEntregaPdf(institucion, acta);
      notify(`Acta descargada (${filename})`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'No se pudo descargar el acta',
        'error'
      );
    } finally {
      setDownloadingActaId(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Top Section Card */}
      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-2.5 max-w-2xl w-full sm:w-auto">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {seccion.descripcion}
            </p>
            {!isCoordinador && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Como Jefe de Área, puede registrar y actualizar entregas únicamente en el área asignada a su jefatura.
              </p>
            )}
            <div className="flex sm:inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-x-auto no-scrollbar max-w-full">
              <button
                type="button"
                onClick={() => setViewMode('por_area')}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'por_area'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Por área
              </button>
              <button
                type="button"
                onClick={() => setViewMode('por_evaluacion')}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'por_evaluacion'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Por evaluación
              </button>
              <button
                type="button"
                onClick={() => setViewMode('actas')}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'actas'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                Actas ({actas.length})
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              disabled={
                viewMode === 'por_area'
                  ? !activeArea || !activeEval
                  : viewMode === 'por_evaluacion'
                  ? !activeGeneralGroup || generalEvalRows.length === 0
                  : !activeEval && (!activeGeneralGroup || generalEvalRows.length === 0)
              }
              onClick={
                viewMode === 'por_evaluacion' || (!activeEval && Boolean(activeGeneralGroup))
                  ? handleOpenInformeGeneral
                  : handleOpenInformeArea
              }
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              <FileBarChart2 className="w-4 h-4" />
              Informe
            </button>
            {areasConocimiento.length > 0 && evaluacionesArea.length > 0 && (
              <button
                type="button"
                onClick={() => setHojaFirmasModalOpen(true)}
                className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <FileSignature className="w-4 h-4" />
                Hoja de firmas
              </button>
            )}
            {isCoordinador && areasConocimiento.length > 0 && evaluacionesArea.length > 0 && (
              <button
                type="button"
                onClick={() => setActaModalOpen(true)}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 whitespace-nowrap"
              >
                <FileCheck2 className="w-4 h-4" />
                Acta de entrega-recepción
              </button>
            )}
            {isCoordinador && areasConocimiento.length > 0 && (
              <button
                type="button"
                onClick={() => openCreateEvalModal('general')}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--brand-primary)] text-[var(--brand-primary)] dark:text-sky-300 dark:border-sky-500/60 hover:bg-[var(--brand-primary-soft)] whitespace-nowrap"
              >
                <Globe className="w-4 h-4" />
                Nueva evaluación general
              </button>
            )}
            {isCoordinador && (
              <button
                type="button"
                onClick={openCreateAreaModal}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Nueva área de conocimiento
              </button>
            )}
          </div>
        </div>

        <ComplianceBar
          label="Cumplimiento general en Evaluaciones por Área"
          entregados={globalStats.entregados}
          totalEsperado={globalStats.totalEsperado}
        />
      </div>

      {/* Empty state if no Areas */}
      {viewMode === 'actas' ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Actas de entrega-recepción generadas
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registro histórico en Firestore con respaldo de entregas y descarga directa en PDF.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchActas}
                  onChange={(e) => setSearchActas(e.target.value)}
                  placeholder="Buscar acta, evaluación, cédula..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 w-64"
                />
              </div>
              {isCoordinador && areasConocimiento.length > 0 && evaluacionesArea.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActaModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nueva acta
                </button>
              )}
            </div>
          </div>

          {actasFiltradas.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <FileCheck2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {actas.length === 0
                  ? 'Aún no se han generado actas de entrega-recepción'
                  : 'No hay actas que coincidan con la búsqueda'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {actas.length === 0
                  ? 'Use el botón "Acta de entrega-recepción" para emitir el acta con Anexo 1 automático.'
                  : 'Intente con otro número de acta, nombre o cédula.'}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Actas Cards (< 768px) */}
              <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
                {actasFiltradas.map((acta) => (
                  <div key={acta.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-mono-tabular font-bold text-[var(--brand-primary)] dark:text-sky-400">
                          {acta.numero} · {formatFechaEcuador(acta.fecha)}
                        </p>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {acta.evaluacionNombre}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Recibe: {acta.recibe.nombres} ({acta.recibe.cursoParalelo})
                        </p>
                      </div>
                      <span className="text-[11px] font-mono-tabular px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                        {acta.documentos.length} doc(s)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={downloadingActaId === acta.id}
                        onClick={() => handleRedownloadActa(acta)}
                        className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        {downloadingActaId === acta.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                        Descargar PDF
                      </button>
                      {isCoordinador && (
                        <button
                          type="button"
                          onClick={() => setActaToDelete(acta)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400"
                          title="Eliminar acta"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Actas Table (>= 768px) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <th className="px-4 py-3">Número</th>
                      <th className="px-4 py-3">Evaluación</th>
                      <th className="px-4 py-3">Quien recibe</th>
                      <th className="px-4 py-3">Curso / Calidad</th>
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3 text-center">Anexo 1</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {actasFiltradas.map((acta) => (
                      <tr
                        key={acta.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap font-mono-tabular">
                          {acta.numero}
                        </td>
                        <td className="px-4 py-3 text-slate-800 dark:text-slate-200">
                          <p className="font-medium">{acta.evaluacionNombre}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {acta.areaNombre ? `Área: ${acta.areaNombre}` : 'Evaluación general'}
                            {acta.evaluacionTipo ? ` · ${acta.evaluacionTipo}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {acta.recibe.nombres}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                            C.I.: {acta.recibe.cedula}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                          <p className="font-medium">{acta.recibe.cursoParalelo}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {acta.recibe.calidad}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400 font-mono-tabular whitespace-nowrap">
                          {formatFechaEcuador(acta.fecha)}
                        </td>
                        <td className="px-4 py-3 text-center font-mono-tabular">
                          <span className="inline-flex px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                            {acta.documentos.length} doc(s)
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={downloadingActaId === acta.id}
                              onClick={() => handleRedownloadActa(acta)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                            >
                              {downloadingActaId === acta.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                              Descargar PDF
                            </button>
                            {isCoordinador && (
                              <button
                                type="button"
                                onClick={() => setActaToDelete(acta)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                                title="Eliminar acta"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : areasConocimiento.length === 0 ? (
        <div className="p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <Layers className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No hay áreas de conocimiento creadas
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {isCoordinador
              ? 'Cree sus áreas de conocimiento, designe a un Jefe de Área y seleccione a los docentes participantes. Un mismo docente puede participar en varias áreas.'
              : 'El coordinador aún no ha creado áreas de conocimiento.'}
          </p>
          {isCoordinador && (
            <button
              type="button"
              onClick={openCreateAreaModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
            >
              <Plus className="w-4 h-4" />
              Crear primera área
            </button>
          )}
        </div>
      ) : viewMode === 'por_evaluacion' ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {generalGroups.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Globe className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No hay evaluaciones generales creadas
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {isCoordinador
                  ? 'Cree una evaluación general para replicarla en todas o en varias áreas de conocimiento y comparar el cumplimiento institucional.'
                  : 'El coordinador aún no ha creado evaluaciones generales.'}
              </p>
              {isCoordinador && (
                <button
                  type="button"
                  onClick={() => openCreateEvalModal('general')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
                >
                  <Globe className="w-4 h-4" />
                  Nueva evaluación general
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="w-full sm:max-w-md space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Evaluación general seleccionada
                    </label>
                    <select
                      value={activeGeneralGroup?.grupoId || ''}
                      onChange={(e) => setSelectedGrupoId(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                    >
                      {generalGroups.map((g) => (
                        <option key={g.grupoId} value={g.grupoId}>
                          {g.nombre} ({g.tipo}) · {g.items.length} área(s)
                        </option>
                      ))}
                    </select>
                  </div>

                  {activeGeneralGroup && (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        Tipo: <strong className="text-slate-800 dark:text-slate-200">{activeGeneralGroup.tipo}</strong>
                      </span>
                      {activeGeneralGroup.fechaLimite && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            Fecha límite:{' '}
                            <strong className="text-slate-800 dark:text-slate-200 font-mono-tabular">
                              {formatFechaEcuador(activeGeneralGroup.fechaLimite)}
                            </strong>
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {generalEvalRows.length} área(s) incluida(s)
                      </span>
                    </div>
                  )}
                </div>

                {activeGeneralGroup && (
                  <ComplianceBar
                    label={`Cumplimiento institucional total: ${activeGeneralGroup.nombre}`}
                    entregados={generalEvalTotals.entregaron}
                    totalEsperado={generalEvalTotals.participantes}
                  />
                )}
              </div>

              {/* Mobile Cards Por Evaluación (< 768px) */}
              <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
                {generalEvalRows.map((row) => {
                  const { pctNumber, pctLabel } = formatPct(
                    row.entregaronCount,
                    row.participantesCount
                  );
                  const barHex = getComplianceColorHex(pctNumber);
                  return (
                    <button
                      key={row.evaluacion.id}
                      type="button"
                      onClick={() => {
                        setSelectedAreaId(row.area.id);
                        setSelectedEvalId(row.evaluacion.id);
                        setViewMode('por_area');
                      }}
                      className="w-full text-left p-4 space-y-2 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: row.area.color }}
                          />
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {row.area.nombre}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-mono-tabular font-bold ${getComplianceTextClass(
                            pctNumber
                          )}`}
                        >
                          {pctLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        Jefe: {row.jefeNombre} · {row.entregaronCount} de {row.participantesCount} entregaron
                      </p>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, pctNumber)}%`,
                            backgroundColor: barHex,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <th className="px-4 py-3 min-w-[200px]">Área de conocimiento</th>
                      <th className="px-4 py-3 min-w-[210px]">Jefe de Área</th>
                      <th className="px-4 py-3 w-28 text-center">Participantes</th>
                      <th className="px-4 py-3 w-28 text-center">Entregaron</th>
                      <th className="px-4 py-3 w-28 text-center">Pendientes</th>
                      <th className="px-4 py-3 min-w-[180px]">% de Cumplimiento</th>
                      <th className="px-4 py-3 w-28 text-right">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {generalEvalRows.map((row) => {
                      const { pctNumber, pctLabel } = formatPct(
                        row.entregaronCount,
                        row.participantesCount
                      );
                      const barHex = getComplianceColorHex(pctNumber);
                      const pctTextCls = getComplianceTextClass(pctNumber);
                      return (
                        <tr
                          key={row.evaluacion.id}
                          onClick={() => {
                            setSelectedAreaId(row.area.id);
                            setSelectedEvalId(row.evaluacion.id);
                            setViewMode('por_area');
                          }}
                          className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: row.area.color }}
                                aria-hidden="true"
                              />
                              <span>{row.area.nombre}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                            {row.jefeNombre}
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular text-slate-700 dark:text-slate-300">
                            {row.participantesCount}
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                            {row.entregaronCount}
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular font-semibold text-amber-700 dark:text-amber-400">
                            {row.pendientesCount}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden min-w-[80px]">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${Math.min(100, pctNumber)}%`,
                                    backgroundColor: barHex,
                                  }}
                                />
                              </div>
                              <span className={`font-mono-tabular font-bold w-12 text-right ${pctTextCls}`}>
                                {pctLabel}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-primary)] dark:text-sky-400 whitespace-nowrap">
                              Abrir
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    {(() => {
                      const totalPct = formatPct(
                        generalEvalTotals.entregaron,
                        generalEvalTotals.participantes
                      );
                      return (
                        <tr className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs font-bold text-slate-900 dark:text-slate-100">
                          <td className="px-4 py-3" colSpan={2}>
                            TOTAL EN LA INSTITUCIÓN ({generalEvalRows.length} área(s))
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular">
                            {generalEvalTotals.participantes}
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular text-emerald-700 dark:text-emerald-400">
                            {generalEvalTotals.entregaron}
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular text-amber-700 dark:text-amber-400">
                            {generalEvalTotals.pendientes}
                          </td>
                          <td className="px-4 py-3" colSpan={2}>
                            <span className={`font-mono-tabular ${getComplianceTextClass(totalPct.pctNumber)}`}>
                              Cumplimiento total: {totalPct.pctLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })()}
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Area Cards Selector: horizontal scroll on mobile, grid on sm+ */}
          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-3 px-3 sm:mx-0 sm:px-0">
            {areasConocimiento.map((area) => {
              const isSelected = activeArea?.id === area.id;
              const stats = getAreaStats(area);
              const jefe = area.jefeAreaId ? docMap.get(area.jefeAreaId) : undefined;
              const editable = canEditArea(area);
              return (
                <div
                  key={area.id}
                  onClick={() => {
                    setSelectedAreaId(area.id);
                    setSelectedEvalId('');
                  }}
                  className={`cursor-pointer min-w-[240px] sm:min-w-0 shrink-0 p-3.5 sm:p-4 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 mt-1"
                        style={{ backgroundColor: area.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {area.nombre}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          Jefe: {jefe ? jefe.apellidosNombres : 'Sin asignar'}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                          {stats.partCount} participante(s) · {stats.evalCount} evaluación(es)
                          {!isCoordinador && editable ? ' · Tu área' : ''}
                        </p>
                      </div>
                    </div>
                    {isCoordinador && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditAreaModal(area);
                          }}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          title="Editar área"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAreaToDelete(area);
                          }}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                          title="Eliminar área"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <ComplianceBar
                    compact
                    entregados={stats.entregados}
                    totalEsperado={stats.totalEsperado}
                  />
                </div>
              );
            })}
          </div>

          {/* Selected Area Workspace */}
          {activeArea && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              {/* Area Banner */}
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-4 h-4 rounded-md shrink-0"
                      style={{ backgroundColor: activeArea.color }}
                    />
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {activeArea.nombre}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
                          <Award className="w-3.5 h-3.5" />
                          Jefe de Área:{' '}
                          {jefeDocente
                            ? `${jefeDocente.titulo ? jefeDocente.titulo + ' ' : ''}${jefeDocente.apellidosNombres}`
                            : 'Sin designar'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {activeArea.participantesIds.length} participante(s)
                        </span>
                      </div>
                    </div>
                  </div>

                  {isCoordinador && (
                    <div className="flex flex-wrap items-center gap-2">
                      {missingGruposForActiveArea.length > 0 && (
                        <button
                          type="button"
                          onClick={openAttachModal}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 whitespace-nowrap"
                        >
                          <ListChecks className="w-3.5 h-3.5" />
                          Agregar evaluaciones generales existentes ({missingGruposForActiveArea.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditAreaModal(activeArea)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        Editar participantes / jefe
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreateEvalModal('area')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Nueva evaluación
                      </button>
                    </div>
                  )}
                </div>

                {/* Evaluations Selector inside Area */}
                {evalsDeArea.length === 0 ? (
                  <div className="p-6 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-3">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Esta área aún no tiene evaluaciones creadas.
                    </p>
                    {isCoordinador && missingGruposForActiveArea.length > 0 && (
                      <button
                        type="button"
                        onClick={openAttachModal}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 whitespace-nowrap"
                      >
                        <ListChecks className="w-3.5 h-3.5" />
                        Agregar evaluaciones generales existentes
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                    {evalsDeArea.map((ev) => {
                      const isSel = activeEval?.id === ev.id;
                      const st = getEvalStats(ev, activeArea);
                      return (
                        <div
                          key={ev.id}
                          onClick={() => setSelectedEvalId(ev.id)}
                          className={`cursor-pointer shrink-0 flex items-center gap-3 px-3.5 py-2 min-h-[42px] sm:min-h-0 rounded-lg border text-xs transition-colors ${
                            isSel
                              ? 'bg-[var(--brand-primary-soft)] border-[var(--brand-primary)] text-slate-900 dark:text-white font-semibold'
                              : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            {ev.grupoId && (
                              <span
                                className="inline-flex shrink-0"
                                title="Evaluación general (compartida con otras áreas)"
                              >
                                <Globe className="w-3.5 h-3.5 text-[var(--brand-primary)] dark:text-sky-400" />
                              </span>
                            )}
                            <span>{ev.nombre}</span>
                            <span className="text-[11px] font-normal opacity-75 ml-1">
                              ({ev.tipo}) · {st.entregados}/{st.totalEsperado}
                            </span>
                          </div>
                          {isCoordinador && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditEvalModal(ev);
                                }}
                                className="p-1.5 -m-0.5 opacity-60 hover:opacity-100"
                                title="Editar evaluación"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEvalToDelete(ev);
                                }}
                                className="p-1.5 -m-0.5 text-rose-500 opacity-70 hover:opacity-100"
                                title="Eliminar evaluación"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Active Evaluation Participants Checklist */}
              {activeEval && (
                <div>
                  <div className="sticky top-14 md:static z-20 p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-white/95 dark:bg-slate-900/95 md:bg-slate-50/40 md:dark:bg-slate-800/20 backdrop-blur">
                    {(() => {
                      const st = getEvalStats(activeEval, activeArea);
                      const pct = formatPct(st.entregados, st.totalEsperado);
                      return (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {activeEval.nombre} — {activeEval.tipo}
                              </h4>
                              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                                {activeEval.fechaLimite
                                  ? `Límite: ${formatFechaEcuador(activeEval.fechaLimite)} · `
                                  : ''}
                                {participantesArea.length} participante(s)
                                {!canEditSelectedArea && ' · Solo lectura'}
                              </p>
                            </div>
                            <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md shrink-0">
                              {st.entregados} de {st.totalEsperado} ({pct.pctLabel})
                            </span>
                          </div>

                          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.min(100, pct.pctNumber)}%`,
                                backgroundColor: getComplianceColorHex(pct.pctNumber),
                              }}
                            />
                          </div>
                        </>
                      );
                    })()}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="relative flex-1 min-w-[200px]">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchPart}
                          onChange={(e) => setSearchPart(e.target.value)}
                          placeholder="Filtrar participante del área..."
                          className="w-full pl-9 pr-3 py-2 min-h-[44px] sm:min-h-0 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      {canEditSelectedArea && (
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <button
                            type="button"
                            onClick={async () => {
                              await batchSetEvaluacion(
                                activeEval.id,
                                activeArea.id,
                                participantesArea.map((d) => d.id),
                                true
                              );
                              notify('Participantes marcados como entregados');
                            }}
                            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 whitespace-nowrap"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Marcar todos
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await batchSetEvaluacion(
                                activeEval.id,
                                activeArea.id,
                                participantesArea.map((d) => d.id),
                                false
                              );
                              notify('Participantes desmarcados', 'info');
                            }}
                            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            <Square className="w-3.5 h-3.5" />
                            Desmarcar todos
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Mobile Participants Cards (< 768px) */}
                  <div className="md:hidden p-3 space-y-2.5 overscroll-contain-y bg-slate-50/50 dark:bg-slate-950/30">
                    {participantesArea.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                        No hay participantes asignados a esta área.
                      </div>
                    ) : (
                      participantesArea.map((doc, idx) => {
                        const isJefe = doc.id === activeArea.jefeAreaId;
                        const reg = activeEval.entregas[doc.id];
                        const entregado = Boolean(reg?.entregado);
                        return (
                          <MobileDeliveryCard
                            key={doc.id}
                            numeroDisplay={idx + 1}
                            docente={doc}
                            entregado={entregado}
                            fecha={reg?.fecha}
                            observacion={reg?.observacion || ''}
                            canEdit={canEditSelectedArea}
                            badge={
                              isJefe ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[11px] font-semibold">
                                  <Award className="w-3 h-3" />
                                  Jefe de Área
                                </span>
                              ) : undefined
                            }
                            showEstado
                            estadoNombre={reg?.estado || ''}
                            estadosEntrega={listas.estadosEntrega}
                            onToggleEntregado={(next) =>
                              setEntregaEvaluacion(activeEval.id, activeArea.id, doc.id, {
                                entregado: next,
                              })
                            }
                            onChangeEstado={(estadoNombre) =>
                              setEntregaEvaluacion(activeEval.id, activeArea.id, doc.id, {
                                estadoNombre,
                                entregado: estadoNombre ? true : entregado,
                              })
                            }
                            onChangeObservacion={(observacion) =>
                              setEntregaEvaluacion(activeEval.id, activeArea.id, doc.id, {
                                observacion,
                              })
                            }
                          />
                        );
                      })
                    )}
                  </div>

                  {/* Desktop Table (>= 768px) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                          <th className="px-3 py-3 w-12">N°</th>
                          <th className="px-3 py-3 min-w-[230px]">Participante</th>
                          <th className="px-3 py-3 w-28 text-center">Entregado</th>
                          <th className="px-3 py-3 w-48">Estado</th>
                          <th className="px-3 py-3 w-24">Fecha</th>
                          <th className="px-3 py-3 min-w-[200px]">Observación</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                        {participantesArea.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-4 py-8 text-center text-slate-500 dark:text-slate-400"
                            >
                              No hay participantes asignados a esta área.
                            </td>
                          </tr>
                        ) : (
                          participantesArea.map((doc, idx) => {
                            const isJefe = doc.id === activeArea.jefeAreaId;
                            const reg = activeEval.entregas[doc.id];
                            const entregado = Boolean(reg?.entregado);
                            const estadoNombre = reg?.estado || '';
                            const style = getEstadoStyleByName(
                              estadoNombre,
                              listas.estadosEntrega
                            );

                            return (
                              <tr
                                key={doc.id}
                                className={`transition-colors ${
                                  isJefe
                                    ? 'bg-amber-50/50 dark:bg-amber-950/20'
                                    : entregado
                                    ? 'bg-emerald-50/30 dark:bg-emerald-950/15'
                                    : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                                }`}
                              >
                                <td className="px-3 py-2.5 font-mono-tabular text-slate-500 dark:text-slate-400">
                                  {idx + 1}
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium text-slate-900 dark:text-slate-100">
                                      {doc.titulo ? `${doc.titulo} ` : ''}
                                      {doc.apellidosNombres}
                                    </span>
                                    {isJefe && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[11px] font-semibold whitespace-nowrap">
                                        <Award className="w-3 h-3" />
                                        Jefe de Área
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {doc.jornada || 'Sin jornada'}
                                    {doc.cursos ? ` · ${doc.cursos}` : ''}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-center">
                                  <label
                                    className={`inline-flex items-center justify-center gap-2 px-2.5 py-1.5 rounded-lg ${
                                      canEditSelectedArea
                                        ? 'cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800'
                                        : 'cursor-default opacity-80'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      disabled={!canEditSelectedArea}
                                      checked={entregado}
                                      onChange={(e) =>
                                        setEntregaEvaluacion(
                                          activeEval.id,
                                          activeArea.id,
                                          doc.id,
                                          { entregado: e.target.checked }
                                        )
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
                                    disabled={!canEditSelectedArea}
                                    value={estadoNombre}
                                    onChange={(e) =>
                                      setEntregaEvaluacion(
                                        activeEval.id,
                                        activeArea.id,
                                        doc.id,
                                        {
                                          estadoNombre: e.target.value,
                                          entregado: e.target.value ? true : entregado,
                                        }
                                      )
                                    }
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
                                    disabled={!canEditSelectedArea}
                                    value={reg?.observacion || ''}
                                    onChange={(e) =>
                                      setEntregaEvaluacion(
                                        activeEval.id,
                                        activeArea.id,
                                        doc.id,
                                        { observacion: e.target.value }
                                      )
                                    }
                                    placeholder={
                                      canEditSelectedArea ? 'Observación opcional...' : '—'
                                    }
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-70"
                                  />
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Mobile Floating Action Button (+) with Quick Actions */}
      {isCoordinador && (
        <>
          {fabMenuOpen && (
            <div
              className="md:hidden fixed inset-0 z-30 bg-slate-950/35"
              onClick={() => setFabMenuOpen(false)}
            />
          )}
          <div className="md:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex flex-col items-end gap-2">
            {fabMenuOpen && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-2 w-60 space-y-1">
                {areasConocimiento.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setFabMenuOpen(false);
                        openCreateEvalModal('area');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] text-xs font-medium rounded-xl text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <Plus className="w-4 h-4 text-[var(--brand-primary)] dark:text-sky-400" />
                      Nueva evaluación (área)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFabMenuOpen(false);
                        openCreateEvalModal('general');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] text-xs font-medium rounded-xl text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <Globe className="w-4 h-4 text-[var(--brand-primary)] dark:text-sky-400" />
                      Nueva evaluación general
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setFabMenuOpen(false);
                    openCreateAreaModal();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] text-xs font-medium rounded-xl text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <Layers className="w-4 h-4 text-[var(--brand-primary)] dark:text-sky-400" />
                  Nueva área de conocimiento
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (areasConocimiento.length === 0) {
                  openCreateAreaModal();
                } else {
                  setFabMenuOpen((prev) => !prev);
                }
              }}
              className="w-14 h-14 rounded-full text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform"
              style={{ backgroundColor: 'var(--brand-primary)' }}
              aria-label="Crear área o evaluación"
            >
              <Plus
                className={`w-6 h-6 transition-transform ${fabMenuOpen ? 'rotate-45' : ''}`}
              />
            </button>
          </div>
        </>
      )}

      {/* Modal Crear / Editar Área de Conocimiento (Fullscreen on mobile) */}
      {areaModalOpen && isCoordinador && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full h-[100dvh] md:h-auto md:max-w-2xl md:max-h-[92vh] bg-white dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 rounded-none md:rounded-xl shadow-xl flex flex-col overflow-hidden">
            <div className="sticky top-0 z-10 flex items-center justify-between px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingArea ? 'Editar área de conocimiento' : 'Nueva área de conocimiento'}
              </h3>
              <button
                type="button"
                onClick={() => setAreaModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveArea} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain-y">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nombre del área *
                  </label>
                  <input
                    type="text"
                    required
                    value={areaNombre}
                    onChange={(e) => setAreaNombre(e.target.value)}
                    placeholder="Ej. Matemática y Física, Lengua y Literatura..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Color identificador
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {AREA_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAreaColor(hex)}
                        className={`w-6 h-6 rounded-md border-2 ${
                          areaColor === hex
                            ? 'border-slate-900 dark:border-white scale-110'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Color ${hex}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Jefe de Área (se incluye automáticamente como participante)
                </label>
                <select
                  value={jefeAreaId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setJefeAreaId(id);
                    if (id && !participantesIds.includes(id)) {
                      setParticipantesIds((prev) => [id, ...prev]);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="">Seleccionar Jefe de Área...</option>
                  {docentesActivos.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.numero}. {d.titulo ? `${d.titulo} ` : ''}
                      {d.apellidosNombres}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Docentes participantes ({participantesIds.length} seleccionado(s))
                  </label>
                  <input
                    type="text"
                    value={modalDocSearch}
                    onChange={(e) => setModalDocSearch(e.target.value)}
                    placeholder="Buscar docente..."
                    className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
                  {modalDocentesFiltered.map((d) => {
                    const checked = participantesIds.includes(d.id);
                    const isJefe = d.id === jefeAreaId;
                    return (
                      <label
                        key={d.id}
                        className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <span className="flex items-center gap-2.5 text-slate-800 dark:text-slate-200">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleParticipanteInModal(d.id)}
                            className="w-4 h-4 rounded border-slate-300"
                          />
                          <span>
                            <span className="font-mono-tabular text-slate-400 mr-1.5">
                              {d.numero}.
                            </span>
                            {d.titulo ? `${d.titulo} ` : ''}
                            {d.apellidosNombres}
                          </span>
                        </span>
                        {isJefe && (
                          <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            Jefe de Área
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              </div>
              <div className="sticky bottom-0 z-10 px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setAreaModalOpen(false)}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
                >
                  {editingArea ? 'Guardar cambios' : 'Crear área'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Nueva / Editar Evaluación (Fullscreen on mobile) */}
      {evalModalOpen && isCoordinador && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full h-[100dvh] md:h-auto md:max-w-lg md:max-h-[92vh] bg-white dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 rounded-none md:rounded-xl shadow-xl flex flex-col overflow-hidden">
            <div className="sticky top-0 z-10 flex items-center justify-between px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingEval
                  ? 'Editar evaluación'
                  : applyScope === 'all'
                  ? 'Nueva evaluación general'
                  : 'Nueva evaluación'}
              </h3>
              <button
                type="button"
                onClick={() => setEvalModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEval} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain-y">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nombre de la evaluación *
                </label>
                <input
                  type="text"
                  required
                  value={evalNombre}
                  onChange={(e) => setEvalNombre(e.target.value)}
                  placeholder="Ej. Evaluación Diagnóstica Trimestre 1"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Tipo de evaluación *
                  </label>
                  <select
                    value={evalTipo}
                    onChange={(e) => setEvalTipo(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {listas.tiposEvaluacion.map((t) => (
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
                    value={evalFechaLimite}
                    onChange={(e) => setEvalFechaLimite(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                  />
                </div>
              </div>

              {!editingEval ? (
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Aplicar a
                  </label>
                  <div className="space-y-2">
                    {activeArea && (
                      <label className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <input
                          type="radio"
                          name="applyScope"
                          checked={applyScope === 'single'}
                          onChange={() => setApplyScope('single')}
                          className="accent-[var(--brand-primary)]"
                        />
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          Solo esta área ({activeArea.nombre})
                        </span>
                      </label>
                    )}

                    <label className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <input
                        type="radio"
                        name="applyScope"
                        checked={applyScope === 'all'}
                        onChange={() => {
                          setApplyScope('all');
                          setSelectedScopeAreaIds(areasConocimiento.map((a) => a.id));
                        }}
                        className="accent-[var(--brand-primary)]"
                      />
                      <span className="text-slate-800 dark:text-slate-200 font-medium">
                        Todas las áreas ({areasConocimiento.length} área(s))
                      </span>
                    </label>

                    <label className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <input
                        type="radio"
                        name="applyScope"
                        checked={applyScope === 'selected'}
                        onChange={() => setApplyScope('selected')}
                        className="accent-[var(--brand-primary)]"
                      />
                      <span className="text-slate-800 dark:text-slate-200 font-medium">
                        Seleccionar áreas
                      </span>
                    </label>
                  </div>

                  {applyScope === 'selected' && (
                    <div className="mt-2 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                      <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {selectedScopeAreaIds.length} de {areasConocimiento.length} seleccionada(s)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedScopeAreaIds.length === areasConocimiento.length) {
                              setSelectedScopeAreaIds([]);
                            } else {
                              setSelectedScopeAreaIds(areasConocimiento.map((a) => a.id));
                            }
                          }}
                          className="font-medium text-[var(--brand-primary)] dark:text-sky-400 hover:underline"
                        >
                          {selectedScopeAreaIds.length === areasConocimiento.length
                            ? 'Desmarcar todas'
                            : 'Marcar todas'}
                        </button>
                      </div>
                      <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                        {areasConocimiento.map((area) => {
                          const checked = selectedScopeAreaIds.includes(area.id);
                          return (
                            <label
                              key={area.id}
                              className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                            >
                              <span className="flex items-center gap-2.5 text-slate-800 dark:text-slate-200">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleScopeAreaId(area.id)}
                                  className="w-4 h-4 rounded border-slate-300"
                                />
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: area.color }}
                                />
                                <span>{area.nombre}</span>
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono-tabular">
                                {area.participantesIds.length} part.
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {applyScope !== 'single' && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Se creará una copia independiente en cada área seleccionada iniciando en 0 % con sus propios participantes.
                    </p>
                  )}
                </div>
              ) : (
                editingEval.grupoId && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      ¿Aplicar el cambio solo a esta área o a todas las áreas de esta evaluación?
                    </p>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <input
                          type="radio"
                          name="editScopeChoice"
                          checked={editScopeChoice === 'single'}
                          onChange={() => setEditScopeChoice('single')}
                          className="accent-[var(--brand-primary)]"
                        />
                        <span className="text-slate-800 dark:text-slate-200">
                          Solo a esta área ({areaMap.get(editingEval.areaId)?.nombre || 'Área actual'})
                        </span>
                      </label>
                      <label className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <input
                          type="radio"
                          name="editScopeChoice"
                          checked={editScopeChoice === 'group'}
                          onChange={() => setEditScopeChoice('group')}
                          className="accent-[var(--brand-primary)]"
                        />
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          A todas las áreas de esta evaluación ({editingEvalGroupCount} área(s))
                        </span>
                      </label>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Las entregas ya registradas en cada área nunca se modifican.
                    </p>
                  </div>
                )
              )}

              </div>
              <div className="sticky bottom-0 z-10 px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setEvalModalOpen(false)}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEval}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
                >
                  {savingEval
                    ? 'Guardando...'
                    : editingEval
                    ? 'Guardar cambios'
                    : 'Crear evaluación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Agregar evaluaciones generales existentes a un área (Fullscreen on mobile) */}
      {attachModalOpen && isCoordinador && activeArea && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full h-[100dvh] md:h-auto md:max-w-md bg-white dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 rounded-none md:rounded-xl shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Agregar evaluaciones generales existentes
              </h3>
              <button
                type="button"
                onClick={() => setAttachModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAttachMissingGrupos} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain-y">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Seleccione las evaluaciones generales que desea sumar al área{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {activeArea.nombre}
                  </strong>
                  . Cada una iniciará en 0 % con los participantes del área.
                </p>

                <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {attachSelectedGrupoIds.length} seleccionada(s)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (attachSelectedGrupoIds.length === missingGruposForActiveArea.length) {
                          setAttachSelectedGrupoIds([]);
                        } else {
                          setAttachSelectedGrupoIds(
                            missingGruposForActiveArea.map((g) => g.grupoId)
                          );
                        }
                      }}
                      className="font-medium text-[var(--brand-primary)] dark:text-sky-400 hover:underline min-h-[36px] px-1"
                    >
                      {attachSelectedGrupoIds.length === missingGruposForActiveArea.length
                        ? 'Desmarcar todas'
                        : 'Marcar todas'}
                    </button>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {missingGruposForActiveArea.map((g) => {
                      const checked = attachSelectedGrupoIds.includes(g.grupoId);
                      return (
                        <label
                          key={g.grupoId}
                          className="flex items-start gap-2.5 px-3 py-3 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setAttachSelectedGrupoIds((prev) =>
                                prev.includes(g.grupoId)
                                  ? prev.filter((id) => id !== g.grupoId)
                                  : [...prev, g.grupoId]
                              )
                            }
                            className="w-5 h-5 mt-0.5 rounded border-slate-300"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {g.nombre}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {g.tipo}
                              {g.fechaLimite
                                ? ` · Límite: ${formatFechaEcuador(g.fechaLimite)}`
                                : ''}
                              {' · '}
                              {g.items.length} área(s)
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="sticky bottom-0 px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setAttachModalOpen(false)}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={attachSelectedGrupoIds.length === 0 || attachingGrupos}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
                >
                  {attachingGrupos ? 'Agregando...' : 'Agregar al área'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(areaToDelete)}
        title="Eliminar área de conocimiento"
        message={`¿Está seguro de eliminar el área "${areaToDelete?.nombre}" junto con todas sus evaluaciones y entregas?`}
        confirmLabel="Eliminar área"
        onConfirm={async () => {
          if (areaToDelete) {
            await deleteAreaConocimiento(areaToDelete.id);
            notify('Área eliminada', 'info');
            setAreaToDelete(null);
          }
        }}
        onCancel={() => setAreaToDelete(null)}
      />

      {/* Eliminar evaluación individual */}
      <ConfirmModal
        open={Boolean(evalToDelete && !evalToDelete.grupoId)}
        title="Eliminar evaluación"
        message={`¿Está seguro de eliminar la evaluación "${evalToDelete?.nombre}"?`}
        confirmLabel="Eliminar evaluación"
        onConfirm={async () => {
          if (evalToDelete) {
            await deleteEvaluacionArea(evalToDelete.id);
            notify('Evaluación eliminada', 'info');
            setEvalToDelete(null);
          }
        }}
        onCancel={() => setEvalToDelete(null)}
      />

      {/* Eliminar evaluación general (con grupoId): preguntar alcance */}
      {evalToDelete && Boolean(evalToDelete.grupoId) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-6 space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Eliminar evaluación general
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                La evaluación{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  "{evalToDelete.nombre}"
                </strong>{' '}
                pertenece a un grupo aplicado en {evalToDeleteGroupCount} área(s).
              </p>
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200 pt-1">
                ¿Aplicar el cambio solo a esta área o a todas las áreas de esta evaluación?
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={deletingEval}
                onClick={() => setEvalToDelete(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingEval}
                onClick={async () => {
                  setDeletingEval(true);
                  try {
                    await deleteEvaluacionArea(evalToDelete.id);
                    notify('Evaluación eliminada de esta área', 'info');
                    setEvalToDelete(null);
                  } finally {
                    setDeletingEval(false);
                  }
                }}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
              >
                Solo en esta área
              </button>
              <button
                type="button"
                disabled={deletingEval}
                onClick={async () => {
                  if (!evalToDelete.grupoId) return;
                  setDeletingEval(true);
                  try {
                    await deleteEvaluacionGrupo(evalToDelete.grupoId);
                    notify(
                      'Evaluación eliminada de todas las áreas del grupo',
                      'info'
                    );
                    setEvalToDelete(null);
                  } finally {
                    setDeletingEval(false);
                  }
                }}
                className="px-3.5 py-2 text-xs font-medium rounded-lg text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 whitespace-nowrap"
              >
                En todas las áreas ({evalToDeleteGroupCount})
              </button>
            </div>
          </div>
        </div>
      )}

      <InformeCumplimientoModal
        open={Boolean(informeData)}
        institucion={institucion}
        data={informeData}
        onClose={() => setInformeData(null)}
        onNotify={(msg, type) => notify(msg, type)}
      />

      <ActaEntregaModal
        open={actaModalOpen}
        onClose={() => setActaModalOpen(false)}
        institucion={institucion}
        listas={listas}
        docentes={docentes}
        areasConocimiento={areasConocimiento}
        evaluacionesArea={evaluacionesArea}
        generalGroups={generalGroups}
        defaultTarget={defaultDocTarget}
        onCreateActa={createActa}
        onNotify={(msg, type) => notify(msg, type)}
      />

      <HojaFirmasModal
        open={hojaFirmasModalOpen}
        onClose={() => setHojaFirmasModalOpen(false)}
        institucion={institucion}
        docentes={docentes}
        areasConocimiento={areasConocimiento}
        evaluacionesArea={evaluacionesArea}
        generalGroups={generalGroups}
        defaultTarget={defaultDocTarget}
        onNotify={(msg, type) => notify(msg, type)}
      />

      <ConfirmModal
        open={Boolean(actaToDelete)}
        title="Eliminar acta generada"
        message={`¿Está seguro de eliminar el registro de "${actaToDelete?.numero}"?`}
        confirmLabel="Eliminar acta"
        onConfirm={async () => {
          if (actaToDelete) {
            await deleteActa(actaToDelete.id);
            notify('Acta eliminada', 'info');
            setActaToDelete(null);
          }
        }}
        onCancel={() => setActaToDelete(null)}
      />
    </div>
  );
};
