import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Palette,
  ListChecks,
  Database,
  Upload,
  Download,
  Eraser,
  Plus,
  Trash2,
  Sun,
  Moon,
  Save,
  Users,
  ImagePlus,
  Check,
  Sparkles,
} from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { ConfirmModal } from '../components/ConfirmModal';
import { db } from '../firebase';
import { useAppStore } from '../hooks/useAppStore';
import { FullBackupPayload } from '../services/firestoreService';
import { ColorEstado, EstadoSimpleConfig, SeccionConfig } from '../types';
import { getTodayISO } from '../utils/dateUtils';
import { triggerDownload } from '../utils/exportUtils';
import { compressLogoToBase64 } from '../utils/imageCompress';
import { COLOR_OPTIONS } from '../utils/statusStyles';
import { APP_VERSION, APP_BUILD_DATE, RELEASE_HISTORY } from '../utils/version';

type ConfigTab = 'tema' | 'listas' | 'estados' | 'respaldo' | 'version';

const COLOR_PRESETS = [
  { name: 'Azul Institucional', hex: '#1e3a8a' },
  { name: 'Azul Cobalto', hex: '#1d4ed8' },
  { name: 'Esmeralda Fiscal', hex: '#065f46' },
  { name: 'Granate Académico', hex: '#881337' },
  { name: 'Pizarra Oscura', hex: '#0f172a' },
];

interface PendingRestore {
  raw: string;
  resumen: string;
}

export const ConfiguracionPage: React.FC = () => {
  const {
    state,
    isCoordinador,
    toggleDarkMode,
    updateInstitucion,
    updateListas,
    exportBackupJson,
    importBackupJson,
    resetDeliveriesOnly,
    loadInitialNomina,
    notify,
  } = useAppStore();

  const { institucion, listas, docentes } = state;
  const [tab, setTab] = useState<ConfigTab>('tema');
  const [confirmResetDeliveriesOpen, setConfirmResetDeliveriesOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);

  const leftLogoInputRef = useRef<HTMLInputElement>(null);
  const rightLogoInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const [instDraft, setInstDraft] = useState({
    nombre: institucion.nombre,
    codigoAmie: institucion.codigoAmie,
    anioLectivo: institucion.anioLectivo,
    ciudad: institucion.ciudad || 'Quito',
    nombreCoordinador: institucion.nombreCoordinador,
    nombreRector: institucion.nombreRector,
    logoIzquierdo: institucion.logoIzquierdo || '',
    logoDerecho: institucion.logoDerecho || '',
  });
  const [colorDraft, setColorDraft] = useState(institucion.colorPrimario);
  const [savingInst, setSavingInst] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [compressingSide, setCompressingSide] = useState<'left' | 'right' | null>(null);
  const [dragSide, setDragSide] = useState<'left' | 'right' | null>(null);

  useEffect(() => {
    setInstDraft({
      nombre: institucion.nombre,
      codigoAmie: institucion.codigoAmie,
      anioLectivo: institucion.anioLectivo,
      ciudad: institucion.ciudad || 'Quito',
      nombreCoordinador: institucion.nombreCoordinador,
      nombreRector: institucion.nombreRector,
      logoIzquierdo: institucion.logoIzquierdo || '',
      logoDerecho: institucion.logoDerecho || '',
    });
    setColorDraft(institucion.colorPrimario);
  }, [
    institucion.nombre,
    institucion.codigoAmie,
    institucion.anioLectivo,
    institucion.ciudad,
    institucion.nombreCoordinador,
    institucion.nombreRector,
    institucion.logoIzquierdo,
    institucion.logoDerecho,
    institucion.colorPrimario,
  ]);

  // Local drafts for secciones & estados names/descriptions so typing is smooth
  const [seccionesDraft, setSeccionesDraft] = useState<SeccionConfig[]>(listas.secciones);
  const [estadosDraft, setEstadosDraft] = useState<EstadoSimpleConfig[]>(listas.estadosEntrega);

  useEffect(() => {
    setSeccionesDraft(listas.secciones);
  }, [listas.secciones]);

  useEffect(() => {
    setEstadosDraft(listas.estadosEntrega);
  }, [listas.estadosEntrega]);

  const [newSeccionNombre, setNewSeccionNombre] = useState('');
  const [newSeccionDesc, setNewSeccionDesc] = useState('');

  const [newPlanif, setNewPlanif] = useState('');
  const [newEval, setNewEval] = useState('');
  const [newRevisionTipo, setNewRevisionTipo] = useState('');
  const [newCurso, setNewCurso] = useState('');
  const [newJornada, setNewJornada] = useState('');

  const [newEstadoNombre, setNewEstadoNombre] = useState('');
  const [newEstadoColor, setNewEstadoColor] = useState<ColorEstado>('blue');

  const [exportingJson, setExportingJson] = useState(false);
  const [importingJson, setImportingJson] = useState(false);
  const [resettingDeliveries, setResettingDeliveries] = useState(false);
  const [loadingNomina, setLoadingNomina] = useState(false);

  const showSavedIndicator = () => {
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 3500);
  };

  const handleSaveInstitucion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCoordinador || savingInst) return;
    setSavingInst(true);
    try {
      await setDoc(
        doc(db, 'config', 'institucion'),
        {
          nombre: instDraft.nombre.trim(),
          amie: instDraft.codigoAmie.trim(),
          anioLectivo: instDraft.anioLectivo.trim(),
          ciudad: instDraft.ciudad.trim() || 'Quito',
          coordinador: instDraft.nombreCoordinador.trim(),
          rector: instDraft.nombreRector.trim(),
          logoIzquierdo: instDraft.logoIzquierdo || '',
          logoDerecho: instDraft.logoDerecho || '',
        },
        { merge: true }
      );
      showSavedIndicator();
      notify('Identidad institucional guardada en Firestore');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'No se pudo guardar en Firestore',
        'error'
      );
    } finally {
      setSavingInst(false);
    }
  };

  const processLogoFile = async (side: 'left' | 'right', file: File) => {
    if (!isCoordinador) return;
    setCompressingSide(side);
    try {
      const compressedBase64 = await compressLogoToBase64(file, 150 * 1024);
      if (side === 'left') {
        setInstDraft((p) => ({ ...p, logoIzquierdo: compressedBase64 }));
        await setDoc(
          doc(db, 'config', 'institucion'),
          { logoIzquierdo: compressedBase64 },
          { merge: true }
        );
      } else {
        setInstDraft((p) => ({ ...p, logoDerecho: compressedBase64 }));
        await setDoc(
          doc(db, 'config', 'institucion'),
          { logoDerecho: compressedBase64 },
          { merge: true }
        );
      }
      showSavedIndicator();
      const kb = Math.round(compressedBase64.length / 1024);
      notify(
        `${side === 'left' ? 'Logo izquierdo' : 'Logo derecho'} guardado (${kb} KB)`
      );
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : 'La imagen es muy grande, use una más liviana',
        'error'
      );
    } finally {
      setCompressingSide(null);
      if (side === 'left' && leftLogoInputRef.current) {
        leftLogoInputRef.current.value = '';
      }
      if (side === 'right' && rightLogoInputRef.current) {
        rightLogoInputRef.current.value = '';
      }
    }
  };

  const handleLogoUpload = async (
    side: 'left' | 'right',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processLogoFile(side, file);
  };

  const handleLogoDrop = async (
    side: 'left' | 'right',
    e: React.DragEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDragSide(null);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processLogoFile(side, file);
    }
  };

  const handleRemoveLogo = async (side: 'left' | 'right') => {
    if (!isCoordinador) return;
    if (side === 'left') {
      setInstDraft((p) => ({ ...p, logoIzquierdo: '' }));
      await setDoc(doc(db, 'config', 'institucion'), { logoIzquierdo: '' }, { merge: true });
      notify('Logo izquierdo eliminado', 'info');
    } else {
      setInstDraft((p) => ({ ...p, logoDerecho: '' }));
      await setDoc(doc(db, 'config', 'institucion'), { logoDerecho: '' }, { merge: true });
      notify('Logo derecho eliminado', 'info');
    }
    showSavedIndicator();
  };

  const handleExportJson = async () => {
    setExportingJson(true);
    try {
      const json = await exportBackupJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
      triggerDownload(blob, `respaldo_control_entregas_${getTodayISO()}.json`);
      notify('Respaldo descargado con todas las colecciones de Firestore');
    } catch {
      notify('No se pudo exportar el respaldo desde Firestore', 'error');
    } finally {
      setExportingJson(false);
    }
  };

  const handleSelectRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      try {
        const parsed = JSON.parse(raw) as FullBackupPayload;
        if (
          !parsed ||
          typeof parsed !== 'object' ||
          !parsed.institucion ||
          !parsed.listas ||
          !Array.isArray(parsed.docentes)
        ) {
          throw new Error('El archivo JSON no corresponde a un respaldo válido.');
        }
        const resumen = [
          `${parsed.docentes.length} docente(s)`,
          `${(parsed.mesesGestion || []).length} mes(es)`,
          `${(parsed.planificaciones || []).length} planificación(es)`,
          `${(parsed.areasConocimiento || []).length} área(s)`,
          `${(parsed.evaluacionesArea || []).length} evaluación(es)`,
          `${(parsed.revisiones || []).length} revisión(es)`,
          `${(parsed.comunicados || []).length} comunicado(s)`,
          ...(Array.isArray(parsed.usuarios)
            ? [`${parsed.usuarios.length} usuario(s)`]
            : []),
        ].join(', ');
        setPendingRestore({ raw, resumen });
      } catch (err) {
        notify(
          err instanceof Error ? err.message : 'Error al leer el archivo de respaldo JSON',
          'error'
        );
      }
      if (backupInputRef.current) backupInputRef.current.value = '';
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setImportingJson(true);
    try {
      await importBackupJson(pendingRestore.raw);
      setPendingRestore(null);
      notify('Respaldo restaurado correctamente en Firestore');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Error al restaurar el respaldo en Firestore',
        'error'
      );
    } finally {
      setImportingJson(false);
    }
  };

  const handleCommitSeccionField = async (secId: string) => {
    const draft = seccionesDraft.find((s) => s.id === secId);
    const original = listas.secciones.find((s) => s.id === secId);
    if (!draft || !original) return;
    if (draft.nombre === original.nombre && draft.descripcion === original.descripcion) {
      return;
    }
    try {
      await updateListas((prev) => ({
        ...prev,
        secciones: prev.secciones.map((s) =>
          s.id === secId
            ? {
                ...s,
                nombre: draft.nombre.trim() || original.nombre,
                descripcion: draft.descripcion.trim(),
              }
            : s
        ),
      }));
    } catch {
      // Manejado en store
    }
  };

  const handleCommitEstadoNombre = async (estId: string) => {
    const draft = estadosDraft.find((e) => e.id === estId);
    const original = listas.estadosEntrega.find((e) => e.id === estId);
    if (!draft || !original || draft.nombre === original.nombre) return;
    try {
      await updateListas((prev) => ({
        ...prev,
        estadosEntrega: prev.estadosEntrega.map((item) =>
          item.id === estId
            ? { ...item, nombre: draft.nombre.trim() || original.nombre }
            : item
        ),
      }));
    } catch {
      // Manejado en store
    }
  };

  const addStringItem = async (
    key:
      | 'tiposPlanificacion'
      | 'tiposEvaluacion'
      | 'tiposRevision'
      | 'cursosParalelos'
      | 'jornadas',
    value: string,
    clearFn: (v: string) => void
  ) => {
    const clean = value.trim();
    if (!clean) return;
    if ((listas[key] || []).includes(clean)) {
      clearFn('');
      return;
    }
    try {
      await updateListas((prev) => ({
        ...prev,
        [key]: [...(prev[key] || []), clean],
      }));
      clearFn('');
      notify('Elemento agregado');
    } catch {
      // Manejado en store
    }
  };

  const removeStringItem = async (
    key:
      | 'tiposPlanificacion'
      | 'tiposEvaluacion'
      | 'tiposRevision'
      | 'cursosParalelos'
      | 'jornadas',
    value: string
  ) => {
    try {
      await updateListas((prev) => ({
        ...prev,
        [key]: (prev[key] || []).filter((item) => item !== value),
      }));
    } catch {
      // Manejado en store
    }
  };

  const handleAddSeccion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSeccionNombre.trim()) return;
    const sec: SeccionConfig = {
      id: `sec-custom-${Date.now()}`,
      nombre: newSeccionNombre.trim(),
      descripcion: newSeccionDesc.trim() || 'Sección personalizada de entregas pedagógicas.',
      tipo: 'personalizada',
      activa: true,
    };
    try {
      await updateListas((prev) => ({
        ...prev,
        secciones: [...prev.secciones, sec],
      }));
      setNewSeccionNombre('');
      setNewSeccionDesc('');
      notify('Nueva sección agregada al menú');
    } catch {
      // Manejado en store
    }
  };

  const handleAddEstado = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEstadoNombre.trim()) return;
    const est: EstadoSimpleConfig = {
      id: `est-${Date.now()}`,
      nombre: newEstadoNombre.trim(),
      color: newEstadoColor,
    };
    try {
      await updateListas((prev) => ({
        ...prev,
        estadosEntrega: [...prev.estadosEntrega, est],
      }));
      setNewEstadoNombre('');
      notify('Estado agregado');
    } catch {
      // Manejado en store
    }
  };

  return (
    <div className="space-y-6">
      {/* Tarjeta superior: Identidad institucional (solo coordinador) */}
      {isCoordinador && (
        <form
          onSubmit={handleSaveInstitucion}
          className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] dark:text-sky-300 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Identidad institucional
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Datos y logos institucionales visibles en la cabecera de la app y en todos los PDF generados
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              {savedFeedback && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <Check className="w-3.5 h-3.5" />
                  Guardado ✓
                </span>
              )}
              <button
                type="submit"
                disabled={savingInst}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                {savingInst ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nombre de la institución
              </label>
              <input
                type="text"
                value={instDraft.nombre}
                onChange={(e) => setInstDraft((p) => ({ ...p, nombre: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Código AMIE
              </label>
              <input
                type="text"
                value={instDraft.codigoAmie}
                onChange={(e) => setInstDraft((p) => ({ ...p, codigoAmie: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Año lectivo
              </label>
              <input
                type="text"
                placeholder="Ej. 2026 – 2027"
                value={instDraft.anioLectivo}
                onChange={(e) => setInstDraft((p) => ({ ...p, anioLectivo: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Ciudad
              </label>
              <input
                type="text"
                placeholder="Quito"
                value={instDraft.ciudad}
                onChange={(e) => setInstDraft((p) => ({ ...p, ciudad: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nombre del Coordinador Pedagógico
              </label>
              <input
                type="text"
                value={instDraft.nombreCoordinador}
                onChange={(e) =>
                  setInstDraft((p) => ({ ...p, nombreCoordinador: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nombre del Rector
              </label>
              <input
                type="text"
                value={instDraft.nombreRector}
                onChange={(e) => setInstDraft((p) => ({ ...p, nombreRector: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Dos recuadros lado a lado: Logo izquierdo y Logo derecho */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {(
              [
                {
                  side: 'left' as const,
                  title: 'Logo izquierdo',
                  src: instDraft.logoIzquierdo,
                  inputRef: leftLogoInputRef,
                },
                {
                  side: 'right' as const,
                  title: 'Logo derecho',
                  src: instDraft.logoDerecho,
                  inputRef: rightLogoInputRef,
                },
              ] as const
            ).map((box) => {
              const isDragging = dragSide === box.side;
              const isCompressing = compressingSide === box.side;
              return (
                <div
                  key={box.side}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragSide(box.side);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragSide((cur) => (cur === box.side ? null : cur));
                  }}
                  onDrop={(e) => handleLogoDrop(box.side, e)}
                  className={`p-4 rounded-xl border-2 border-dashed transition-colors flex flex-col items-center justify-between gap-3 text-center ${
                    isDragging
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {box.title}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      PNG, JPG, SVG · máx. 150 KB
                    </span>
                  </div>

                  <input
                    ref={box.inputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml"
                    onChange={(e) => handleLogoUpload(box.side, e)}
                    className="hidden"
                  />

                  {box.src ? (
                    <div className="w-full flex flex-col items-center gap-3 py-2">
                      <div className="p-2 rounded-lg bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                        <img
                          src={box.src}
                          alt={box.title}
                          className="h-[120px] w-auto max-w-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          disabled={compressingSide !== null}
                          onClick={() => box.inputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {isCompressing ? 'Procesando…' : 'Cambiar'}
                        </button>
                        <button
                          type="button"
                          disabled={compressingSide !== null}
                          onClick={() => handleRemoveLogo(box.side)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Quitar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full py-5 flex flex-col items-center justify-center gap-2.5">
                      <div className="w-11 h-11 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400">
                        <ImagePlus className="w-5 h-5" />
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Arrastra y suelta el archivo aquí
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Se redimensionará a máx. 300 px de alto en PNG transparente
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={compressingSide !== null}
                        onClick={() => box.inputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {isCompressing ? 'Procesando…' : 'Subir imagen'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </form>
      )}

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar md:flex-wrap p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {[
          { id: 'tema' as ConfigTab, label: 'Apariencia y Tema', icon: Palette },
          { id: 'listas' as ConfigTab, label: 'Secciones y Listas', icon: ListChecks },
          { id: 'estados' as ConfigTab, label: 'Estados de Entrega', icon: Palette },
          { id: 'respaldo' as ConfigTab, label: 'Respaldo y Reinicio', icon: Database },
          { id: 'version' as ConfigTab, label: 'Versión y Actualizaciones', icon: Sparkles },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'text-white bg-[var(--brand-primary)]'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Apariencia y Tema */}
      {tab === 'tema' && (
        <div className="max-w-xl p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Apariencia y color primario
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            {COLOR_PRESETS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={async () => {
                  setColorDraft(c.hex);
                  await updateInstitucion({ colorPrimario: c.hex });
                }}
                className={`w-8 h-8 rounded-lg border-2 transition-transform ${
                  colorDraft.toLowerCase() === c.hex
                    ? 'border-slate-900 dark:border-white scale-105'
                    : 'border-transparent'
                }`}
                style={{ backgroundColor: c.hex }}
                title={c.name}
                aria-label={c.name}
              />
            ))}
            <input
              type="color"
              value={colorDraft}
              onChange={(e) => setColorDraft(e.target.value)}
              onBlur={() => {
                if (colorDraft !== institucion.colorPrimario) {
                  updateInstitucion({ colorPrimario: colorDraft });
                }
              }}
              className="w-8 h-8 rounded cursor-pointer border border-slate-200 dark:border-slate-700"
              title="Color personalizado"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Modo de visualización
            </span>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {institucion.modoOscuro ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" /> Cambiar a claro
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" /> Cambiar a oscuro
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Secciones y Listas */}
      {tab === 'listas' && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Secciones de entrega
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Los cambios de texto se guardan al salir del campo
              </span>
            </div>

            <div className="space-y-3">
              {seccionesDraft.map((sec) => (
                <div
                  key={sec.id}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                >
                  <div className="md:col-span-4">
                    <input
                      type="text"
                      value={sec.nombre}
                      onChange={(e) =>
                        setSeccionesDraft((prev) =>
                          prev.map((s) =>
                            s.id === sec.id ? { ...s, nombre: e.target.value } : s
                          )
                        )
                      }
                      onBlur={() => handleCommitSeccionField(sec.id)}
                      className="w-full px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="md:col-span-6">
                    <input
                      type="text"
                      value={sec.descripcion}
                      onChange={(e) =>
                        setSeccionesDraft((prev) =>
                          prev.map((s) =>
                            s.id === sec.id ? { ...s, descripcion: e.target.value } : s
                          )
                        )
                      }
                      onBlur={() => handleCommitSeccionField(sec.id)}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center justify-end gap-3 text-xs">
                    <label className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sec.activa}
                        onChange={(e) =>
                          updateListas((prev) => ({
                            ...prev,
                            secciones: prev.secciones.map((s) =>
                              s.id === sec.id ? { ...s, activa: e.target.checked } : s
                            ),
                          }))
                        }
                      />
                      Activa
                    </label>
                    {sec.tipo === 'personalizada' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateListas((prev) => ({
                            ...prev,
                            secciones: prev.secciones.filter((s) => s.id !== sec.id),
                          }))
                        }
                        className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded"
                        title="Eliminar sección personalizada"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddSeccion}
              className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
            >
              <input
                type="text"
                value={newSeccionNombre}
                onChange={(e) => setNewSeccionNombre(e.target.value)}
                placeholder="Nombre de nueva sección (ej. Proyectos Escolares)"
                className="md:col-span-4 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                value={newSeccionDesc}
                onChange={(e) => setNewSeccionDesc(e.target.value)}
                placeholder="Descripción breve..."
                className="md:col-span-6 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="md:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar sección
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                title: 'Tipos de planificación',
                key: 'tiposPlanificacion' as const,
                value: newPlanif,
                setter: setNewPlanif,
                placeholder: 'Nuevo tipo de planificación...',
              },
              {
                title: 'Tipos de evaluación',
                key: 'tiposEvaluacion' as const,
                value: newEval,
                setter: setNewEval,
                placeholder: 'Nuevo tipo de evaluación...',
              },
              {
                title: 'Tipos de revisión',
                key: 'tiposRevision' as const,
                value: newRevisionTipo,
                setter: setNewRevisionTipo,
                placeholder: 'Nuevo tipo de revisión...',
              },
              {
                title: 'Cursos y paralelos',
                key: 'cursosParalelos' as const,
                value: newCurso,
                setter: setNewCurso,
                placeholder: 'Ej. 3BGU C...',
              },
              {
                title: 'Jornadas',
                key: 'jornadas' as const,
                value: newJornada,
                setter: setNewJornada,
                placeholder: 'Ej. Nocturna...',
              },
            ].map((cfg) => (
              <div
                key={cfg.key}
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {cfg.title}
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={cfg.value}
                    onChange={(e) => cfg.setter(e.target.value)}
                    placeholder={cfg.placeholder}
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => addStringItem(cfg.key, cfg.value, cfg.setter)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap shrink-0"
                  >
                    Agregar
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-lg">
                  {(listas[cfg.key] || []).map((item) => (
                    <div
                      key={item}
                      className="px-3 py-2 flex items-center justify-between text-xs text-slate-700 dark:text-slate-300"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        onClick={() => removeStringItem(cfg.key, item)}
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                        aria-label={`Quitar ${item}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Estados de entrega (Planificaciones y Evaluaciones) */}
      {tab === 'estados' && (
        <div className="max-w-2xl p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Estados de entrega (Planificaciones y Evaluaciones)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Personalice las opciones del selector desplegable de estados
            </p>
          </div>

          <div className="space-y-2.5">
            {estadosDraft.map((est) => (
              <div
                key={est.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  value={est.nombre}
                  onChange={(e) =>
                    setEstadosDraft((prev) =>
                      prev.map((item) =>
                        item.id === est.id ? { ...item, nombre: e.target.value } : item
                      )
                    )
                  }
                  onBlur={() => handleCommitEstadoNombre(est.id)}
                  className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                <select
                  value={est.color}
                  onChange={(e) =>
                    updateListas((prev) => ({
                      ...prev,
                      estadosEntrega: prev.estadosEntrega.map((item) =>
                        item.id === est.id
                          ? { ...item, color: e.target.value as ColorEstado }
                          : item
                      ),
                    }))
                  }
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {COLOR_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    updateListas((prev) => ({
                      ...prev,
                      estadosEntrega: prev.estadosEntrega.filter((item) => item.id !== est.id),
                    }))
                  }
                  className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg"
                  title="Eliminar estado"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddEstado}
            className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={newEstadoNombre}
              onChange={(e) => setNewEstadoNombre(e.target.value)}
              placeholder="Nuevo estado (ej. Revisado)..."
              className="flex-1 min-w-[180px] px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
            <select
              value={newEstadoColor}
              onChange={(e) => setNewEstadoColor(e.target.value as ColorEstado)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {COLOR_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap shrink-0"
            >
              Agregar estado
            </button>
          </form>
        </div>
      )}

      {/* Tab 4: Respaldo y Reinicio */}
      {tab === 'respaldo' && (
        <div
          className={`grid grid-cols-1 gap-6 ${
            docentes.length === 0 ? 'md:grid-cols-3' : 'md:grid-cols-2'
          }`}
        >
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Respaldo JSON en Firestore
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Exporte todas las colecciones de Firestore (institución, nómina, meses, planificaciones, áreas, evaluaciones, revisiones, comunicados, usuarios y entregas) a un archivo JSON o restaure desde un respaldo previo.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={exportingJson}
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                {exportingJson ? 'Descargando…' : 'Descargar respaldo'}
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleSelectRestoreFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={importingJson}
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                {importingJson ? 'Restaurando…' : 'Restaurar respaldo'}
              </button>
            </div>
          </div>

          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Reiniciar entregas (0%)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Vacía el mapa de entregas de meses, planificaciones, evaluaciones, documentos de revisión y secciones personalizadas (0.0%), limpiando checks, fechas y observaciones sin borrar la nómina ni los registros creados.
            </p>
            <button
              type="button"
              disabled={resettingDeliveries}
              onClick={() => setConfirmResetDeliveriesOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Eraser className="w-4 h-4" />
              {resettingDeliveries ? 'Reiniciando…' : 'Reiniciar entregas'}
            </button>
          </div>

          {docentes.length === 0 && (
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Cargar nómina inicial
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                La colección de docentes en Firestore está vacía. Cargue en lote la nómina institucional inicial (42 registros).
              </p>
              <button
                type="button"
                disabled={loadingNomina}
                onClick={async () => {
                  setLoadingNomina(true);
                  try {
                    const count = await loadInitialNomina();
                    notify(`Nómina inicial cargada (${count} registros)`, 'success');
                  } catch {
                    notify('No se pudo cargar la nómina inicial', 'error');
                  } finally {
                    setLoadingNomina(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Users className="w-4 h-4" />
                {loadingNomina ? 'Cargando…' : 'Cargar nómina inicial'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Versión y Actualizaciones */}
      {tab === 'version' && (
        <div className="max-w-3xl space-y-6">
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[var(--brand-primary)]" />
                  Control de versión y actualización
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Estado actual de la PWA, compilación y control de versiones del sistema
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  notify('Comprobando actualizaciones con el servidor...');
                  if ('serviceWorker' in navigator) {
                    navigator.serviceWorker.getRegistration().then((reg) => {
                      if (reg) {
                        reg.update().then(() => {
                          notify('Aplicación actualizada. Recargando...', 'success');
                          setTimeout(() => window.location.reload(), 1000);
                        });
                      } else {
                        window.location.reload();
                      }
                    });
                  } else {
                    window.location.reload();
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap shrink-0"
              >
                Buscar actualización
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Versión instalada</p>
                <p className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono-tabular">
                  v{APP_VERSION}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Fecha de compilación</p>
                <p className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono-tabular">
                  {APP_BUILD_DATE}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Estado de PWA</p>
                <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 mt-2 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Actualizada y activa
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Historial de versiones y cambios (Changelog)
            </h3>
            <div className="space-y-4 divide-y divide-slate-100 dark:divide-slate-800">
              {RELEASE_HISTORY.map((rel) => (
                <div key={rel.version} className="pt-4 first:pt-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 text-xs font-mono-tabular font-bold rounded-lg bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] dark:text-sky-300">
                        v{rel.version}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {rel.fecha}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                    {rel.descripcion}
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-xs text-slate-600 dark:text-slate-400 pl-1">
                    {rel.cambios.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingRestore)}
        title="Restaurar respaldo en Firestore"
        message={
          pendingRestore
            ? `Se importarán y sobrescribirán datos en Firestore (${pendingRestore.resumen}). ¿Desea continuar?`
            : ''
        }
        confirmLabel={importingJson ? 'Restaurando…' : 'Sí, restaurar respaldo'}
        destructive={false}
        onConfirm={handleConfirmRestore}
        onCancel={() => {
          if (!importingJson) setPendingRestore(null);
        }}
      />

      <ConfirmModal
        open={confirmResetDeliveriesOpen}
        title="Reiniciar entregas a 0%"
        message="¿Está seguro de reiniciar todas las entregas? Todos los checks quedarán desmarcados (0.0%), sin borrar la nómina, los meses, las planificaciones ni las áreas creadas."
        confirmLabel="Sí, reiniciar entregas"
        destructive={false}
        onConfirm={async () => {
          setResettingDeliveries(true);
          try {
            await resetDeliveriesOnly();
            setConfirmResetDeliveriesOpen(false);
            notify('Todas las entregas se reiniciaron a 0.0%', 'info');
          } catch {
            notify('No se pudieron reiniciar las entregas en Firestore', 'error');
          } finally {
            setResettingDeliveries(false);
          }
        }}
        onCancel={() => setConfirmResetDeliveriesOpen(false)}
      />
    </div>
  );
};
