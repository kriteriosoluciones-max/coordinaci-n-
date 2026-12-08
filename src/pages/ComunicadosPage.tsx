import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  FileText,
  Download,
  Eye,
  Pencil,
  Copy,
  Trash2,
  X,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAppStore } from '../hooks/useAppStore';
import {
  ComunicadoOficial,
  DestinatarioComunicadoTipo,
  TipoComunicadoOficial,
} from '../types';
import { generateComunicadoPdf } from '../utils/comunicadosExport';
import { formatFechaEcuador, formatFechaLargaEcuador, getTodayISO } from '../utils/dateUtils';

const TIPO_LABELS: Record<TipoComunicadoOficial, string> = {
  memorandum: 'Memorándum',
  comunicado: 'Comunicado Oficial',
  circular: 'Circular',
};

interface PlantillaComunicado {
  id: string;
  label: string;
  tipo: TipoComunicadoOficial;
  destinatarioTipo: DestinatarioComunicadoTipo;
  asunto: string;
  cuerpo: string;
}

const PLANTILLAS: PlantillaComunicado[] = [
  {
    id: 'reunion',
    label: 'Convocatoria a reunión pedagógica',
    tipo: 'memorandum',
    destinatarioTipo: 'todos',
    asunto: 'Convocatoria a reunión de Coordinación Pedagógica',
    cuerpo:
      'Por medio del presente me dirijo a usted(es) con un cordial saludo y a la vez convocar a la reunión pedagógica institucional que se llevará a cabo el día [FECHA], a las [HORA], en [LUGAR].\n\nOrden del día:\n1. Revisión de lineamientos pedagógicos del período.\n2. Seguimiento de entregas de planificaciones y evaluaciones.\n3. Asuntos varios.\n\nAgradecemos su puntual asistencia.',
  },
  {
    id: 'solicitud-docs',
    label: 'Solicitud de entrega de documentos',
    tipo: 'memorandum',
    destinatarioTipo: 'todos',
    asunto: 'Solicitud de entrega de planificaciones / evaluaciones pedagógicas',
    cuerpo:
      'Con un cordial saludo, solicito gentilmente hacer llegar a Coordinación Pedagógica la documentación correspondiente a [DETALLE DEL DOCUMENTO], hasta el día [FECHA LÍMITE].\n\nSe recuerda verificar que el documento cuente con los datos informativos completos, firmas de responsabilidad y rúbricas actualizadas.\n\nAgradecemos su compromiso y puntualidad.',
  },
  {
    id: 'recordatorio',
    label: 'Recordatorio de cumplimiento',
    tipo: 'memorandum',
    destinatarioTipo: 'docentes',
    asunto: 'Recordatorio de entrega pendiente en Coordinación Pedagógica',
    cuerpo:
      'Por medio del presente comunico que, revisado el registro de control de entregas de Coordinación Pedagógica, consta pendiente la presentación de [DOCUMENTO PENDIENTE].\n\nSolicito muy comedidamente regularizar dicha entrega en un plazo máximo de [PLAZO / FECHA], a fin de mantener al día los expedientes académicos institucionales.',
  },
  {
    id: 'comunicado-general',
    label: 'Comunicado oficial general',
    tipo: 'comunicado',
    destinatarioTipo: 'todos',
    asunto: 'Disposiciones generales para el desarrollo de actividades académicas',
    cuerpo:
      'Coordinación Pedagógica comunica a toda la comunidad educativa las siguientes disposiciones vigentes a partir de la presente fecha:\n\n• [DISPOSICIÓN 1]\n• [DISPOSICIÓN 2]\n\nSolicitamos su colaboración para dar cumplimiento oportuno a lo establecido en beneficio de nuestros estudiantes.',
  },
  {
    id: 'circular-padres',
    label: 'Circular a padres de familia',
    tipo: 'circular',
    destinatarioTipo: 'padres',
    asunto: 'Información importante sobre evaluaciones y actividades académicas',
    cuerpo:
      'Estimados padres de familia y representantes legales:\n\nReciban un atento saludo de parte de la institución. Por medio de la presente ponemos en su conocimiento que [DETALLE DE LA INFORMACIÓN O CRONOGRAMA].\n\nAgradecemos de antemano su valioso apoyo en el acompañamiento formativo de sus representados.',
  },
];

export const ComunicadosPage: React.FC = () => {
  const {
    state,
    isCoordinador,
    createComunicado,
    updateComunicado,
    deleteComunicado,
    notify,
  } = useAppStore();

  const { docentes, areasConocimiento, comunicados, institucion } = state;

  const docentesActivos = useMemo(
    () =>
      docentes
        .filter((d) => !d.esAutoridad && d.estado === 'Activo')
        .sort((a, b) => a.apellidosNombres.localeCompare(b.apellidosNombres, 'es')),
    [docentes]
  );

  const [tipoFiltro, setTipoFiltro] = useState<'todos' | TipoComunicadoOficial>('todos');
  const [search, setSearch] = useState('');

  // Modal Crear / Editar
  const [formOpen, setFormOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<ComunicadoOficial | null>(null);
  const [tipo, setTipo] = useState<TipoComunicadoOficial>('memorandum');
  const [numero, setNumero] = useState('');
  const [fecha, setFecha] = useState(getTodayISO());
  const [ciudad, setCiudad] = useState(institucion.ciudad || 'Quito');
  const [destinatarioTipo, setDestinatarioTipo] =
    useState<DestinatarioComunicadoTipo>('todos');
  const [destinatariosIds, setDestinatariosIds] = useState<string[]>([]);
  const [docPickerSearch, setDocPickerSearch] = useState('');
  const [areaId, setAreaId] = useState(areasConocimiento[0]?.id || '');
  const [destinatarioResumen, setDestinatarioResumen] = useState(
    'Personal Docente de la Institución'
  );
  const [destinatarioCargo, setDestinatarioCargo] = useState('Docentes');
  const [remitenteNombre, setRemitenteNombre] = useState(
    institucion.nombreCoordinador || 'Coordinación Pedagógica'
  );
  const [remitenteCargo, setRemitenteCargo] = useState('Coordinador/a Pedagógico/a');
  const [conCopia, setConCopia] = useState('');
  const [asunto, setAsunto] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [despedida, setDespedida] = useState('Atentamente,');
  const [incluirVistoBuenoRector, setIncluirVistoBuenoRector] = useState(false);
  const [estadoDoc, setEstadoDoc] = useState<'emitido' | 'borrador'>('emitido');
  const [saving, setSaving] = useState(false);

  // Preview & PDF download state
  const [previewDoc, setPreviewDoc] = useState<ComunicadoOficial | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [docToDelete, setDocToDelete] = useState<ComunicadoOficial | null>(null);

  const stats = useMemo(() => {
    const memos = comunicados.filter((c) => c.tipo === 'memorandum').length;
    const coms = comunicados.filter((c) => c.tipo === 'comunicado').length;
    const circs = comunicados.filter((c) => c.tipo === 'circular').length;
    const borradores = comunicados.filter((c) => c.estadoDoc === 'borrador').length;
    return {
      total: comunicados.length,
      memos,
      comsCircs: coms + circs,
      borradores,
    };
  }, [comunicados]);

  const filteredComunicados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return comunicados.filter((c) => {
      if (tipoFiltro !== 'todos' && c.tipo !== tipoFiltro) return false;
      if (!q) return true;
      return (
        c.numero.toLowerCase().includes(q) ||
        c.asunto.toLowerCase().includes(q) ||
        c.destinatarioResumen.toLowerCase().includes(q) ||
        c.cuerpo.toLowerCase().includes(q)
      );
    });
  }, [comunicados, tipoFiltro, search]);

  const pickerDocentes = useMemo(() => {
    const q = docPickerSearch.trim().toLowerCase();
    if (!q) return docentesActivos;
    return docentesActivos.filter(
      (d) =>
        d.apellidosNombres.toLowerCase().includes(q) ||
        d.cedula.includes(q) ||
        d.cursos.toLowerCase().includes(q)
    );
  }, [docentesActivos, docPickerSearch]);

  const getSuggestedCorrelativePreview = (targetTipo: TipoComunicadoOficial) => {
    const anio = (institucion.anioLectivo || '2026 - 2027').trim();
    const sameTypeYear = comunicados.filter(
      (c) => c.tipo === targetTipo && (c.anioLectivo || '').trim() === anio
    );
    const maxCorr = sameTypeYear.reduce(
      (max, c) => Math.max(max, Number(c.correlativo) || 0),
      sameTypeYear.length
    );
    const nextNum = String(maxCorr + 1).padStart(3, '0');
    const prefix =
      targetTipo === 'memorandum'
        ? 'MEMO'
        : targetTipo === 'circular'
        ? 'CIRCULAR'
        : 'COMUNICADO';
    return `${prefix} N° ${nextNum}-${anio.replace(/\s+/g, '')}-CP`;
  };

  const syncRecipientSummaryFromType = (
    nextType: DestinatarioComunicadoTipo,
    nextIds: string[],
    nextAreaId: string
  ) => {
    if (nextType === 'todos') {
      setDestinatarioResumen('Personal Docente de la Institución');
      setDestinatarioCargo('Docentes');
    } else if (nextType === 'padres') {
      setDestinatarioResumen('Padres de Familia y Representantes Legales');
      setDestinatarioCargo('Comunidad Educativa');
    } else if (nextType === 'area') {
      const area = areasConocimiento.find((a) => a.id === nextAreaId);
      setDestinatarioResumen(
        area ? `Docentes del Área de ${area.nombre}` : 'Área de Conocimiento'
      );
      setDestinatarioCargo('Área Académica');
    } else if (nextType === 'docentes') {
      const selectedDocs = docentesActivos.filter((d) => nextIds.includes(d.id));
      if (selectedDocs.length === 1) {
        const d = selectedDocs[0];
        setDestinatarioResumen(
          `${d.titulo ? d.titulo + ' ' : ''}${d.apellidosNombres}`
        );
        setDestinatarioCargo(
          d.cursos ? `Docente (${d.cursos})` : 'Docente de la Institución'
        );
      } else if (selectedDocs.length > 1) {
        setDestinatarioResumen(
          selectedDocs
            .map((d) => `${d.titulo ? d.titulo + ' ' : ''}${d.apellidosNombres}`)
            .join(', ')
        );
        setDestinatarioCargo('Docentes');
      } else {
        setDestinatarioResumen('');
        setDestinatarioCargo('Docente');
      }
    }
  };

  const openCreateModal = (defaultTipo: TipoComunicadoOficial = 'memorandum') => {
    setEditingDoc(null);
    setTipo(defaultTipo);
    setNumero('');
    setFecha(getTodayISO());
    setCiudad(institucion.ciudad || 'Quito');
    setDestinatarioTipo('todos');
    setDestinatariosIds([]);
    setDocPickerSearch('');
    setAreaId(areasConocimiento[0]?.id || '');
    setDestinatarioResumen('Personal Docente de la Institución');
    setDestinatarioCargo('Docentes');
    setRemitenteNombre(institucion.nombreCoordinador || 'Coordinación Pedagógica');
    setRemitenteCargo('Coordinador/a Pedagógico/a');
    setConCopia('');
    setAsunto('');
    setCuerpo('');
    setDespedida('Atentamente,');
    setIncluirVistoBuenoRector(false);
    setEstadoDoc('emitido');
    setFormOpen(true);
  };

  const openEditModal = (item: ComunicadoOficial) => {
    setEditingDoc(item);
    setTipo(item.tipo);
    setNumero(item.numero);
    setFecha(item.fecha || getTodayISO());
    setCiudad(item.ciudad || institucion.ciudad || 'Quito');
    setDestinatarioTipo(item.destinatarioTipo || 'otro');
    setDestinatariosIds(item.destinatariosIds || []);
    setDocPickerSearch('');
    setAreaId(item.areaId || areasConocimiento[0]?.id || '');
    setDestinatarioResumen(item.destinatarioResumen);
    setDestinatarioCargo(item.destinatarioCargo || '');
    setRemitenteNombre(item.remitenteNombre);
    setRemitenteCargo(item.remitenteCargo);
    setConCopia(item.conCopia || '');
    setAsunto(item.asunto);
    setCuerpo(item.cuerpo);
    setDespedida(item.despedida || 'Atentamente,');
    setIncluirVistoBuenoRector(Boolean(item.incluirVistoBuenoRector));
    setEstadoDoc(item.estadoDoc || 'emitido');
    setFormOpen(true);
  };

  const openDuplicateModal = (item: ComunicadoOficial) => {
    setEditingDoc(null);
    setTipo(item.tipo);
    setNumero('');
    setFecha(getTodayISO());
    setCiudad(item.ciudad || institucion.ciudad || 'Quito');
    setDestinatarioTipo(item.destinatarioTipo || 'otro');
    setDestinatariosIds(item.destinatariosIds || []);
    setDocPickerSearch('');
    setAreaId(item.areaId || areasConocimiento[0]?.id || '');
    setDestinatarioResumen(item.destinatarioResumen);
    setDestinatarioCargo(item.destinatarioCargo || '');
    setRemitenteNombre(item.remitenteNombre);
    setRemitenteCargo(item.remitenteCargo);
    setConCopia(item.conCopia || '');
    setAsunto(item.asunto);
    setCuerpo(item.cuerpo);
    setDespedida(item.despedida || 'Atentamente,');
    setIncluirVistoBuenoRector(Boolean(item.incluirVistoBuenoRector));
    setEstadoDoc('borrador');
    setFormOpen(true);
    notify('Documento duplicado como nuevo borrador. Ajuste el contenido y guarde.', 'info');
  };

  const applyTemplate = (tplId: string) => {
    const tpl = PLANTILLAS.find((p) => p.id === tplId);
    if (!tpl) return;
    setTipo(tpl.tipo);
    setDestinatarioTipo(tpl.destinatarioTipo);
    syncRecipientSummaryFromType(tpl.destinatarioTipo, destinatariosIds, areaId);
    setAsunto(tpl.asunto);
    setCuerpo(tpl.cuerpo);
  };

  const toggleDocenteDest = (docId: string) => {
    const next = destinatariosIds.includes(docId)
      ? destinatariosIds.filter((id) => id !== docId)
      : [...destinatariosIds, docId];
    setDestinatariosIds(next);
    syncRecipientSummaryFromType('docentes', next, areaId);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!destinatarioResumen.trim() || !asunto.trim() || !cuerpo.trim()) {
      notify('Complete destinatario, asunto y cuerpo del documento', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editingDoc) {
        await updateComunicado(editingDoc.id, {
          tipo,
          numero: numero.trim() || editingDoc.numero,
          fecha,
          ciudad,
          destinatarioTipo,
          destinatariosIds: destinatarioTipo === 'docentes' ? destinatariosIds : [],
          areaId: destinatarioTipo === 'area' ? areaId : undefined,
          destinatarioResumen,
          destinatarioCargo,
          remitenteNombre,
          remitenteCargo,
          conCopia,
          asunto,
          cuerpo,
          despedida,
          incluirVistoBuenoRector,
          estadoDoc,
        });
        notify(`${TIPO_LABELS[tipo]} actualizado`);
      } else {
        const created = await createComunicado({
          tipo,
          numero: numero.trim() || undefined,
          fecha,
          ciudad,
          destinatarioTipo,
          destinatariosIds: destinatarioTipo === 'docentes' ? destinatariosIds : [],
          areaId: destinatarioTipo === 'area' ? areaId : undefined,
          destinatarioResumen,
          destinatarioCargo,
          remitenteNombre,
          remitenteCargo,
          conCopia,
          asunto,
          cuerpo,
          despedida,
          incluirVistoBuenoRector,
          estadoDoc,
        });
        notify(`${TIPO_LABELS[tipo]} ${created.numero} guardado`);
      }
      setFormOpen(false);
    } catch {
      // Manejado en store
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async (item: ComunicadoOficial) => {
    if (downloadingId) return;
    setDownloadingId(item.id);
    try {
      const filename = await generateComunicadoPdf(institucion, item);
      notify(`PDF descargado (${filename})`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'No se pudo generar el PDF',
        'error'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3.5 sm:p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            Total documentos
          </p>
          <p className="mt-1.5 text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="p-3.5 sm:p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            Memorándums
          </p>
          <p className="mt-1.5 text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.memos}
          </p>
        </div>
        <div className="p-3.5 sm:p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            Comunicados y circulares
          </p>
          <p className="mt-1.5 text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.comsCircs}
          </p>
        </div>
        <div className="p-3.5 sm:p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            Borradores
          </p>
          <p className="mt-1.5 text-2xl font-display font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {stats.borradores}
          </p>
        </div>
      </div>

      {/* Header & Controls */}
      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Memorándums y Comunicados Oficiales
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Redacte memorándums, comunicados oficiales y circulares con numeración correlativa y membrete institucional en PDF
            </p>
          </div>
          {isCoordinador && (
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openCreateModal('comunicado')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Nuevo comunicado
              </button>
              <button
                type="button"
                onClick={() => openCreateModal('memorandum')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Nuevo memorándum
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por número, asunto, destinatario o texto..."
              className="w-full pl-9 pr-3 py-2 min-h-[44px] sm:min-h-0 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'memorandum', label: 'Memorándums' },
                { id: 'comunicado', label: 'Comunicados' },
                { id: 'circular', label: 'Circulares' },
              ] as const
            ).map((opt) => {
              const active = tipoFiltro === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTipoFiltro(opt.id)}
                  className={`shrink-0 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Documents List */}
      {filteredComunicados.length === 0 ? (
        <div className="p-8 sm:p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <FileText className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {comunicados.length === 0
              ? 'No hay memorándums ni comunicados registrados'
              : 'No hay coincidencias con su búsqueda'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {isCoordinador
              ? 'Redacte su primer memorándum, comunicado oficial o circular utilizando plantillas editables y exportación directa a PDF con doble logo.'
              : 'Aún no se han emitido documentos oficiales en este módulo.'}
          </p>
          {isCoordinador && comunicados.length === 0 && (
            <button
              type="button"
              onClick={() => openCreateModal('memorandum')}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
            >
              <Plus className="w-4 h-4" />
              Crear primer memorándum
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredComunicados.map((item) => {
            const isDownloading = downloadingId === item.id;
            return (
              <div
                key={item.id}
                className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="min-w-0 space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className="font-mono-tabular font-bold text-[var(--brand-primary)] dark:text-sky-400">
                      {item.numero}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      {TIPO_LABELS[item.tipo]}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      {formatFechaEcuador(item.fecha)}
                    </span>
                    {item.estadoDoc === 'borrador' && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          Borrador
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {item.asunto}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Para:
                    </span>{' '}
                    {item.destinatarioResumen}
                    {' · '}
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      De:
                    </span>{' '}
                    {item.remitenteNombre}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(item)}
                    className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Vista previa
                  </button>
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() => handleDownloadPdf(item)}
                    className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 whitespace-nowrap"
                  >
                    {isDownloading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    PDF
                  </button>
                  {isCoordinador && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-2.5 sm:p-2 min-h-[44px] sm:min-h-0 min-w-[44px] sm:min-w-0 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        title="Editar documento"
                        aria-label="Editar documento"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openDuplicateModal(item)}
                        className="p-2.5 sm:p-2 min-h-[44px] sm:min-h-0 min-w-[44px] sm:min-w-0 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        title="Duplicar como borrador"
                        aria-label="Duplicar documento"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDocToDelete(item)}
                        className="p-2.5 sm:p-2 min-h-[44px] sm:min-h-0 min-w-[44px] sm:min-w-0 flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Eliminar documento"
                        aria-label="Eliminar documento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile FAB */}
      {isCoordinador && (
        <button
          type="button"
          onClick={() => openCreateModal('memorandum')}
          className="md:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 w-14 h-14 rounded-full text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform"
          style={{ backgroundColor: 'var(--brand-primary)' }}
          aria-label="Nuevo memorándum o comunicado"
          title="Nuevo documento"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Modal Crear / Editar Memorándum o Comunicado */}
      {formOpen && isCoordinador && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full h-[100dvh] md:h-auto md:max-h-[92vh] md:max-w-3xl bg-white dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 rounded-none md:rounded-xl shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingDoc
                  ? `Editar ${TIPO_LABELS[tipo]}`
                  : 'Nuevo Memorándum o Comunicado Oficial'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain-y">
                {/* Plantilla rápida (al crear) */}
                {!editingDoc && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--brand-primary)] dark:text-sky-400" />
                      <span>Plantilla rápida (opcional)</span>
                    </div>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) applyTemplate(e.target.value);
                      }}
                      className="w-full min-h-[42px] px-3 py-1.5 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Seleccionar una plantilla institucional…</option>
                      {PLANTILLAS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label} ({TIPO_LABELS[p.tipo]})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Tipo de documento *
                    </label>
                    <select
                      value={tipo}
                      onChange={(e) => setTipo(e.target.value as TipoComunicadoOficial)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      <option value="memorandum">Memorándum</option>
                      <option value="comunicado">Comunicado Oficial</option>
                      <option value="circular">Circular</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Número / Correlativo
                    </label>
                    <input
                      type="text"
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      placeholder={getSuggestedCorrelativePreview(tipo)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Estado
                    </label>
                    <select
                      value={estadoDoc}
                      onChange={(e) =>
                        setEstadoDoc(e.target.value as 'emitido' | 'borrador')
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      <option value="emitido">Emitido</option>
                      <option value="borrador">Borrador</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Fecha *
                    </label>
                    <input
                      type="date"
                      required
                      value={fecha}
                      onChange={(e) => setFecha(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Ciudad
                    </label>
                    <input
                      type="text"
                      value={ciudad}
                      onChange={(e) => setCiudad(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Destinatario */}
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Destinatario (PARA) *
                    </label>
                    <select
                      value={destinatarioTipo}
                      onChange={(e) => {
                        const next = e.target.value as DestinatarioComunicadoTipo;
                        setDestinatarioTipo(next);
                        syncRecipientSummaryFromType(next, destinatariosIds, areaId);
                      }}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      <option value="todos">Todos los docentes de la institución</option>
                      <option value="docentes">Docente(s) específico(s)</option>
                      <option value="area">Área de conocimiento</option>
                      <option value="padres">Padres de familia / Representantes</option>
                      <option value="otro">Otro destinatario personalizado</option>
                    </select>
                  </div>

                  {destinatarioTipo === 'area' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Seleccionar área
                      </label>
                      <select
                        value={areaId}
                        onChange={(e) => {
                          setAreaId(e.target.value);
                          syncRecipientSummaryFromType('area', destinatariosIds, e.target.value);
                        }}
                        className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      >
                        {areasConocimiento.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {destinatarioTipo === 'docentes' && (
                    <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                      <div className="p-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                        <input
                          type="text"
                          value={docPickerSearch}
                          onChange={(e) => setDocPickerSearch(e.target.value)}
                          placeholder="Filtrar docente por nombre o cédula..."
                          className="w-full px-2.5 py-1.5 text-base sm:text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                        {pickerDocentes.map((d) => {
                          const checked = destinatariosIds.includes(d.id);
                          return (
                            <label
                              key={d.id}
                              className="flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleDocenteDest(d.id)}
                                className="w-4 h-4 rounded border-slate-300 shrink-0"
                              />
                              <span className="truncate text-slate-800 dark:text-slate-200">
                                {d.titulo ? `${d.titulo} ` : ''}
                                {d.apellidosNombres}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Texto en &quot;PARA:&quot; *
                      </label>
                      <input
                        type="text"
                        required
                        value={destinatarioResumen}
                        onChange={(e) => setDestinatarioResumen(e.target.value)}
                        placeholder="Ej. Lic. María Gómez / Personal Docente"
                        className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Cargo / referencia destinatario
                      </label>
                      <input
                        type="text"
                        value={destinatarioCargo}
                        onChange={(e) => setDestinatarioCargo(e.target.value)}
                        placeholder="Ej. Docente / Jefe de Área"
                        className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Remitente y C.C. */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      De (Remitente) *
                    </label>
                    <input
                      type="text"
                      required
                      value={remitenteNombre}
                      onChange={(e) => setRemitenteNombre(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Cargo remitente *
                    </label>
                    <input
                      type="text"
                      required
                      value={remitenteCargo}
                      onChange={(e) => setRemitenteCargo(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Con copia (c.c.) opcional
                    </label>
                    <input
                      type="text"
                      value={conCopia}
                      onChange={(e) => setConCopia(e.target.value)}
                      placeholder="Ej. Rectorado, Archivo"
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Asunto y Cuerpo */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Asunto *
                  </label>
                  <input
                    type="text"
                    required
                    value={asunto}
                    onChange={(e) => setAsunto(e.target.value)}
                    placeholder="Ej. Convocatoria a reunión de revisión curricular"
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Contenido del documento *
                  </label>
                  <textarea
                    required
                    rows={7}
                    value={cuerpo}
                    onChange={(e) => setCuerpo(e.target.value)}
                    placeholder="Redacte el cuerpo del memorándum o comunicado oficial..."
                    className="w-full px-3 py-2.5 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Despedida
                    </label>
                    <input
                      type="text"
                      value={despedida}
                      onChange={(e) => setDespedida(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <label className="flex items-center gap-2.5 pt-4 sm:pt-5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer min-h-[44px]">
                    <input
                      type="checkbox"
                      checked={incluirVistoBuenoRector}
                      onChange={(e) => setIncluirVistoBuenoRector(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 accent-[var(--brand-primary)]"
                    />
                    <span>Incluir firma de Visto Bueno (Rectorado)</span>
                  </label>
                </div>
              </div>

              <div className="sticky bottom-0 px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setFormOpen(false)}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
                >
                  {saving
                    ? 'Guardando…'
                    : editingDoc
                    ? 'Guardar cambios'
                    : 'Guardar documento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Vista Previa Documento Oficial */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[1px] p-0 md:p-6 overflow-hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl h-[100dvh] md:h-auto md:max-h-[92vh] bg-slate-100 dark:bg-slate-900 rounded-none md:rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0 pr-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {previewDoc.numero} — {TIPO_LABELS[previewDoc.tipo]}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={downloadingId === previewDoc.id}
                  onClick={() => handleDownloadPdf(previewDoc)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
                >
                  {downloadingId === previewDoc.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  Descargar PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-2 min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Cerrar vista previa"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-6 overscroll-contain-y">
              <div className="bg-white text-slate-900 border border-slate-200 rounded-xl p-6 sm:p-10 shadow-sm space-y-6">
                {/* Encabezado 3 columnas */}
                <div
                  className="grid grid-cols-[64px_1fr_64px] items-center gap-4 pb-4 border-b-2"
                  style={{ borderColor: institucion.colorPrimario || '#1e3a8a' }}
                >
                  <div className="flex items-center justify-start">
                    {institucion.logoIzquierdo ? (
                      <img
                        src={institucion.logoIzquierdo}
                        alt="Logo izquierdo"
                        className="h-16 w-auto max-w-[64px] object-contain"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="h-16 w-16" aria-hidden="true" />
                    )}
                  </div>
                  <div className="text-center min-w-0">
                    <p className="text-sm sm:text-base font-display font-bold uppercase text-slate-900">
                      {institucion.nombre}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Código AMIE: {institucion.codigoAmie || '—'} · Año Lectivo{' '}
                      {institucion.anioLectivo || '—'}
                    </p>
                    <p className="text-xs font-bold uppercase text-slate-900 mt-0.5">
                      COORDINACIÓN PEDAGÓGICA
                    </p>
                  </div>
                  <div className="flex items-center justify-end">
                    {institucion.logoDerecho ? (
                      <img
                        src={institucion.logoDerecho}
                        alt="Logo derecho"
                        className="h-16 w-auto max-w-[64px] object-contain"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="h-16 w-16" aria-hidden="true" />
                    )}
                  </div>
                </div>

                {/* Título y Número */}
                <div className="text-center space-y-1">
                  <h2 className="text-base sm:text-lg font-display font-bold uppercase tracking-wide text-slate-900">
                    {TIPO_LABELS[previewDoc.tipo].toUpperCase()}
                  </h2>
                  <p
                    className="text-xs sm:text-sm font-mono-tabular font-bold"
                    style={{ color: institucion.colorPrimario || '#1e3a8a' }}
                  >
                    {previewDoc.numero}
                  </p>
                </div>

                {/* Metadatos */}
                <div className="border-y border-slate-200 py-3.5 space-y-2 text-xs sm:text-sm">
                  <div className="grid grid-cols-[76px_1fr] gap-2">
                    <span className="font-bold text-slate-600">FECHA:</span>
                    <span className="text-slate-900">
                      {(previewDoc.ciudad || institucion.ciudad || 'Quito').trim()},{' '}
                      {formatFechaLargaEcuador(
                        previewDoc.fecha
                          ? new Date(`${previewDoc.fecha}T12:00:00`)
                          : new Date()
                      )}
                    </span>
                  </div>
                  <div className="grid grid-cols-[76px_1fr] gap-2">
                    <span className="font-bold text-slate-600">PARA:</span>
                    <div>
                      <p className="text-slate-900">{previewDoc.destinatarioResumen}</p>
                      {previewDoc.destinatarioCargo && (
                        <p className="text-xs italic text-slate-500">
                          {previewDoc.destinatarioCargo}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-[76px_1fr] gap-2">
                    <span className="font-bold text-slate-600">DE:</span>
                    <div>
                      <p className="text-slate-900">{previewDoc.remitenteNombre}</p>
                      <p className="text-xs italic text-slate-500">
                        {previewDoc.remitenteCargo}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-[76px_1fr] gap-2">
                    <span className="font-bold text-slate-600">ASUNTO:</span>
                    <span className="font-semibold text-slate-900">
                      {previewDoc.asunto}
                    </span>
                  </div>
                  {previewDoc.conCopia && (
                    <div className="grid grid-cols-[76px_1fr] gap-2">
                      <span className="font-bold text-slate-600">C.C.:</span>
                      <span className="text-slate-700">{previewDoc.conCopia}</span>
                    </div>
                  )}
                </div>

                {/* Cuerpo */}
                <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                  {previewDoc.cuerpo}
                </div>

                {/* Despedida y Firmas */}
                <div className="pt-4 space-y-12 text-xs sm:text-sm text-slate-800">
                  <p>{previewDoc.despedida || 'Atentamente,'}</p>

                  <div
                    className={`grid gap-8 text-center ${
                      previewDoc.incluirVistoBuenoRector
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : 'grid-cols-1'
                    }`}
                  >
                    <div className="flex flex-col items-center">
                      <div className="w-60 border-t border-slate-800 pt-2">
                        <p className="font-bold uppercase text-xs">
                          {previewDoc.remitenteNombre}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {previewDoc.remitenteCargo}
                        </p>
                      </div>
                    </div>

                    {previewDoc.incluirVistoBuenoRector && (
                      <div className="flex flex-col items-center">
                        <div className="w-60 border-t border-slate-800 pt-2">
                          <p className="font-bold uppercase text-xs">
                            {institucion.nombreRector || 'Rector/a'}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Visto Bueno · Rectorado
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(docToDelete)}
        title="Eliminar documento"
        message={
          docToDelete
            ? `¿Está seguro de eliminar ${docToDelete.numero} ("${docToDelete.asunto}")?`
            : ''
        }
        confirmLabel="Eliminar documento"
        onConfirm={async () => {
          if (docToDelete) {
            await deleteComunicado(docToDelete.id);
            notify('Documento eliminado', 'info');
            setDocToDelete(null);
          }
        }}
        onCancel={() => setDocToDelete(null)}
      />
    </div>
  );
};
