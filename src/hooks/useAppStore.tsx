import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  User,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  createDefaultInstitucionConfigDoc,
  createDefaultListas,
  createInitialAppState,
} from '../data/seedConfig';
import { auth, db } from '../firebase';
import {
  ensureConfigInstitucionExists,
  exportAllCollectionsFromFirestore,
  importBackupJsonToFirestore,
  loadInitialNominaToFirestore,
  mapDocenteToFirestore,
  mapFirestoreToDocente,
  reiniciarEntregasEnFirestore,
  saveConfigInstitucion,
  testFirestoreConnection,
} from '../services/firestoreService';
import {
  ActaEntregaRecepcion,
  AppState,
  AreaConocimiento,
  ComunicadoOficial,
  Docente,
  EstadoSimpleConfig,
  EvaluacionAreaItem,
  InstitucionConfig,
  ListasConfig,
  MesGestion,
  PlanificacionItem,
  RevisionDocItem,
  RolUsuario,
  SeccionConfig,
  TipoComunicadoOficial,
  UsuarioPerfil,
} from '../types';
import { getTodayISO } from '../utils/dateUtils';
import { formatFirebaseErrorEs, logFirestoreError, OperationType } from '../utils/firebaseErrors';

export interface ToastMessage {
  id: string;
  title: string;
  type: 'success' | 'info' | 'error';
}

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error';

const DARK_MODE_KEY = 'control_entregas_dark_mode';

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

interface AppStoreContextValue {
  state: AppState;
  authLoading: boolean;
  dataLoading: boolean;
  firebaseUser: User | null;
  usuario: UsuarioPerfil | null;
  usuariosLista: UsuarioPerfil[];
  authError: string | null;
  syncStatus: SyncStatus;
  lastSyncError: string | null;
  toasts: ToastMessage[];
  notify: (title: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  clearAuthError: () => void;
  // Role helpers
  isCoordinador: boolean;
  isLector: boolean;
  canEditArea: (area: AreaConocimiento) => boolean;
  canEditRevision: (rev: RevisionDocItem) => boolean;
  // Auth
  signIn: (email: string, password: string) => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  // Usuarios (solo coordinador)
  saveUsuario: (usuario: UsuarioPerfil) => Promise<void>;
  updateUsuario: (uid: string, patch: Partial<UsuarioPerfil>) => Promise<void>;
  deleteUsuario: (uid: string) => Promise<void>;
  // Nómina inicial y Docentes
  loadInitialNomina: () => Promise<number>;
  addDocente: (docente: Omit<Docente, 'id'>) => Promise<void>;
  updateDocente: (id: string, patch: Partial<Docente>) => Promise<void>;
  deleteDocente: (id: string) => Promise<void>;
  importDocentes: (items: Omit<Docente, 'id'>[]) => Promise<void>;
  // Gestión Participativa Mensual
  addMesGestion: (mes: number, anio: number, fechaLimite?: string) => Promise<string>;
  deleteMesGestion: (mesId: string) => Promise<void>;
  setEntregaGestion: (
    mesId: string,
    docenteId: string,
    patch: { entregado?: boolean; observacion?: string }
  ) => void;
  batchSetGestion: (mesId: string, docenteIds: string[], entregado: boolean) => Promise<void>;
  // Planificaciones
  addPlanificacion: (nombre: string, tipo: string, fechaLimite?: string) => Promise<string>;
  updatePlanificacion: (id: string, patch: Partial<PlanificacionItem>) => Promise<void>;
  deletePlanificacion: (id: string) => Promise<void>;
  setEntregaPlanificacion: (
    planificacionId: string,
    docenteId: string,
    patch: { entregado?: boolean; estadoNombre?: string; observacion?: string }
  ) => void;
  batchSetPlanificacion: (
    planificacionId: string,
    docenteIds: string[],
    entregado: boolean
  ) => Promise<void>;
  // Evaluaciones por Área
  addAreaConocimiento: (area: Omit<AreaConocimiento, 'id' | 'creadoEn'>) => Promise<string>;
  updateAreaConocimiento: (id: string, patch: Partial<AreaConocimiento>) => Promise<void>;
  deleteAreaConocimiento: (id: string) => Promise<void>;
  addEvaluacionArea: (ev: Omit<EvaluacionAreaItem, 'id' | 'creadoEn'>) => Promise<string>;
  createEvaluacionesBatch: (params: {
    areaIds: string[];
    nombre: string;
    tipo: string;
    fechaLimite?: string;
    isGeneral?: boolean;
  }) => Promise<{ grupoId?: string; createdIds: string[] }>;
  updateEvaluacionArea: (id: string, patch: Partial<EvaluacionAreaItem>) => Promise<void>;
  updateEvaluacionGrupo: (grupoId: string, patch: Partial<EvaluacionAreaItem>) => Promise<void>;
  deleteEvaluacionArea: (id: string) => Promise<void>;
  deleteEvaluacionGrupo: (grupoId: string) => Promise<void>;
  addExistingGruposToArea: (areaId: string, grupoIds: string[]) => Promise<number>;
  setEntregaEvaluacion: (
    evaluacionId: string,
    areaId: string,
    docenteId: string,
    patch: { entregado?: boolean; estadoNombre?: string; observacion?: string }
  ) => void;
  batchSetEvaluacion: (
    evaluacionId: string,
    areaId: string,
    docenteIds: string[],
    entregado: boolean
  ) => Promise<void>;
  // Documentos de Revisión
  addRevision: (payload: {
    nombre: string;
    tipo: string;
    alcance: 'todos' | 'area';
    areaId?: string;
    descripcion?: string;
    criterios?: string[];
    fechaLimite?: string;
  }) => Promise<string>;
  updateRevision: (id: string, patch: Partial<RevisionDocItem>) => Promise<void>;
  deleteRevision: (id: string) => Promise<void>;
  setEntregaRevision: (
    revisionId: string,
    docenteId: string,
    patch: {
      entregado?: boolean;
      estadoNombre?: string;
      observacion?: string;
      criterioKey?: string;
      criterioVal?: boolean;
    }
  ) => void;
  batchSetRevision: (
    revisionId: string,
    docenteIds: string[],
    entregado: boolean
  ) => Promise<void>;
  // Secciones personalizadas
  addItemPersonalizado: (
    seccionId: string,
    nombre: string,
    tipo: string,
    fechaLimite?: string
  ) => Promise<string>;
  deleteItemPersonalizado: (id: string) => Promise<void>;
  setEntregaPersonalizada: (
    seccionId: string,
    itemId: string,
    docenteId: string,
    patch: { entregado?: boolean; estadoNombre?: string; observacion?: string }
  ) => void;
  batchSetPersonalizada: (
    seccionId: string,
    itemId: string,
    docenteIds: string[],
    entregado: boolean
  ) => Promise<void>;
  // Actas de entrega-recepción
  createActa: (
    payload: Omit<
      ActaEntregaRecepcion,
      'id' | 'numero' | 'correlativo' | 'anioLectivo' | 'creadoEn' | 'creadoPor'
    >
  ) => Promise<ActaEntregaRecepcion>;
  deleteActa: (actaId: string) => Promise<void>;
  // Memorándums y Comunicados Oficiales
  createComunicado: (
    payload: Omit<
      ComunicadoOficial,
      'id' | 'numero' | 'correlativo' | 'anioLectivo' | 'creadoEn' | 'creadoPor'
    > & { numero?: string }
  ) => Promise<ComunicadoOficial>;
  updateComunicado: (id: string, patch: Partial<ComunicadoOficial>) => Promise<void>;
  deleteComunicado: (id: string) => Promise<void>;
  // Configuración y Respaldo
  toggleDarkMode: () => void;
  updateInstitucion: (patch: Partial<InstitucionConfig>) => Promise<void>;
  updateListas: (updater: (prev: ListasConfig) => ListasConfig) => Promise<void>;
  exportBackupJson: () => Promise<string>;
  importBackupJson: (raw: string) => Promise<void>;
  resetDeliveriesOnly: () => Promise<void>;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

function adjustHexBrightness(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#172554';
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function hexToSoftRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(30, 58, 138, ${alpha})`;
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(DARK_MODE_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  // Listen to OS prefers-color-scheme changes if user has not manually overridden
  useEffect(() => {
    const mql = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mql) return;
    const handleChange = (e: MediaQueryListEvent) => {
      try {
        const saved = window.localStorage.getItem(DARK_MODE_KEY);
        if (saved === null) {
          setDarkMode(e.matches);
        }
      } catch {
        setDarkMode(e.matches);
      }
    };
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  const [state, setState] = useState<AppState>(() => createInitialAppState(darkMode));
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [usuario, setUsuario] = useState<UsuarioPerfil | null>(null);
  const [usuariosLista, setUsuariosLista] = useState<UsuarioPerfil[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const darkModeRef = useRef(darkMode);
  darkModeRef.current = darkMode;

  const pendingWritesRef = useRef(0);
  const debounceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pendingObsRef = useRef<Map<string, string>>(new Map());

  const notify = useCallback((title: string, type: ToastMessage['type'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, title, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const runTrackedWrite = useCallback(
    async <T,>(
      opType: OperationType,
      path: string,
      fn: () => Promise<T>,
      silent = false
    ): Promise<T> => {
      pendingWritesRef.current += 1;
      setSyncStatus('saving');
      setLastSyncError(null);
      try {
        const res = await fn();
        pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
        if (pendingWritesRef.current === 0 && debounceTimersRef.current.size === 0) {
          setSyncStatus('saved');
        }
        return res;
      } catch (error) {
        pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
        const msg = formatFirebaseErrorEs(error);
        setSyncStatus('error');
        setLastSyncError(msg);
        logFirestoreError(error, opType, path);
        if (!silent) {
          notify(msg, 'error');
        }
        throw error;
      }
    },
    [notify]
  );

  // Test Firestore connection on boot
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Apply light/dark & brand color CSS vars + dynamic theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const primary = state.institucion.colorPrimario || '#1e3a8a';
    root.style.setProperty('--brand-primary', primary);
    root.style.setProperty('--brand-primary-hover', adjustHexBrightness(primary, 0.85));
    root.style.setProperty(
      '--brand-primary-soft',
      hexToSoftRgba(primary, darkMode ? 0.22 : 0.1)
    );
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', primary);
    }
  }, [darkMode, state.institucion.colorPrimario]);

  // Keep state.institucion.modoOscuro synced with darkMode
  useEffect(() => {
    setState((prev) => ({
      ...prev,
      institucion: { ...prev.institucion, modoOscuro: darkMode },
    }));
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DARK_MODE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Listen to Firebase Auth state & verify usuarios/{uid}
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        debounceTimersRef.current.forEach((t) => clearTimeout(t));
        debounceTimersRef.current.clear();
        pendingObsRef.current.clear();
        setFirebaseUser(null);
        setUsuario(null);
        setUsuariosLista([]);
        setState(createInitialAppState(darkModeRef.current));
        setSyncStatus('idle');
        setLastSyncError(null);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      try {
        const userSnap = await getDoc(doc(db, 'usuarios', user.uid));
        if (!userSnap.exists()) {
          setAuthError('Usuario sin acceso, contacte al coordinador.');
          await signOut(auth);
          setFirebaseUser(null);
          setUsuario(null);
          setAuthLoading(false);
          return;
        }
        const data = userSnap.data();
        if (data.activo !== true) {
          setAuthError('Usuario sin acceso, contacte al coordinador.');
          await signOut(auth);
          setFirebaseUser(null);
          setUsuario(null);
          setAuthLoading(false);
          return;
        }

        const perfil: UsuarioPerfil = {
          uid: user.uid,
          nombre: String(data.nombre || user.email || 'Usuario'),
          email: String(data.email || user.email || ''),
          rol: (data.rol as RolUsuario) || 'lector',
          docenteId: data.docenteId ? String(data.docenteId) : undefined,
          activo: true,
        };

        setAuthError(null);
        setFirebaseUser(user);
        setUsuario(perfil);
        setAuthLoading(false);

        if (perfil.rol === 'coordinador') {
          ensureConfigInstitucionExists().catch((e) =>
            logFirestoreError(e, OperationType.WRITE, 'config/institucion')
          );
        }
      } catch (error) {
        logFirestoreError(error, OperationType.GET, `usuarios/${user.uid}`);
        setAuthError(
          `No se pudo verificar el acceso del usuario: ${formatFirebaseErrorEs(error)}`
        );
        await signOut(auth);
        setFirebaseUser(null);
        setUsuario(null);
        setAuthLoading(false);
      }
    });

    return () => unsubAuth();
  }, []);

  // Real-time Firestore subscriptions when authenticated & active
  useEffect(() => {
    if (!firebaseUser || !usuario?.activo) return;

    setDataLoading(true);
    const unsubs: Array<() => void> = [];

    const onSnapErr = (path: string) => (err: Error) => {
      logFirestoreError(err, OperationType.GET, path);
      notify(`Error en tiempo real (${path}): ${formatFirebaseErrorEs(err)}`, 'error');
    };

    // 1. config/institucion
    unsubs.push(
      onSnapshot(
        doc(db, 'config', 'institucion'),
        (snap) => {
          if (!snap.exists()) return;
          const d = snap.data();
          const defListas = createDefaultListas();
          const defDoc = createDefaultInstitucionConfigDoc();

          const estadosRaw = Array.isArray(d.estados) ? d.estados : defDoc.estados;
          const estadosParsed: EstadoSimpleConfig[] = estadosRaw.map(
            (e: { id?: string; nombre: string; color?: string }, idx: number) => ({
              id: e.id || `est-${idx}`,
              nombre: e.nombre,
              color: (e.color as EstadoSimpleConfig['color']) || 'slate',
            })
          );

          const rawSecciones: SeccionConfig[] = Array.isArray(d.secciones)
            ? d.secciones
            : defListas.secciones;
          const hasRevisionSec = rawSecciones.some((s) => s.tipo === 'revisiones');
          const defaultRevSec = defListas.secciones.find((s) => s.tipo === 'revisiones');
          const mergedSecciones =
            !hasRevisionSec && defaultRevSec
              ? [...rawSecciones, defaultRevSec]
              : rawSecciones;

          setState((prev) => ({
            ...prev,
            institucion: {
              nombre: String(d.nombre || defDoc.nombre),
              codigoAmie: String(d.amie || defDoc.amie),
              logoIzquierdo: String(d.logoIzquierdo ?? d.logoBase64 ?? ''),
              logoDerecho: String(d.logoDerecho || ''),
              nombreCoordinador: String(d.coordinador || defDoc.coordinador),
              nombreRector: String(d.rector || defDoc.rector),
              ciudad: String(d.ciudad || defDoc.ciudad),
              anioLectivo: String(d.anioLectivo || defDoc.anioLectivo),
              colorPrimario: String(d.colorPrimario || defDoc.colorPrimario),
              modoOscuro: prev.institucion.modoOscuro,
            },
            listas: {
              secciones: mergedSecciones,
              tiposPlanificacion: Array.isArray(d.tiposPlanificacion)
                ? d.tiposPlanificacion
                : defListas.tiposPlanificacion,
              tiposEvaluacion: Array.isArray(d.tiposEvaluacion)
                ? d.tiposEvaluacion
                : defListas.tiposEvaluacion,
              tiposRevision: Array.isArray(d.tiposRevision)
                ? d.tiposRevision
                : defListas.tiposRevision,
              cursosParalelos: Array.isArray(d.cursosParalelos)
                ? d.cursosParalelos
                : defListas.cursosParalelos,
              jornadas: Array.isArray(d.jornadas) ? d.jornadas : defListas.jornadas,
              estadosEntrega: estadosParsed,
            },
          }));
        },
        onSnapErr('config/institucion')
      )
    );

    // 2. docentes
    unsubs.push(
      onSnapshot(
        collection(db, 'docentes'),
        (snap) => {
          const list = snap.docs
            .map((docSnap) => mapFirestoreToDocente(docSnap.id, docSnap.data()))
            .sort((a, b) => a.numero - b.numero);
          setState((prev) => ({ ...prev, docentes: list }));
          setDataLoading(false);
        },
        onSnapErr('docentes')
      )
    );

    const overlayPendingObs = <T extends { observacion: string }>(
      colName: string,
      docId: string,
      rawEntregas: Record<string, T>
    ): Record<string, T> => {
      const prefix = `${colName}/${docId}/`;
      let mutated = false;
      const copy: Record<string, T> = { ...rawEntregas };
      pendingObsRef.current.forEach((obsValue, key) => {
        if (key.startsWith(prefix)) {
          const docenteId = key.slice(prefix.length);
          const cur = copy[docenteId] || ({} as T);
          copy[docenteId] = { ...cur, observacion: obsValue };
          mutated = true;
        }
      });
      return mutated ? copy : rawEntregas;
    };

    // 3. meses
    unsubs.push(
      onSnapshot(
        collection(db, 'meses'),
        (snap) => {
          const list: MesGestion[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              const mesNum = Number(d.mes) || 1;
              const anioNum = Number(d.anio) || new Date().getFullYear();
              const entregas = overlayPendingObs(
                'meses',
                docSnap.id,
                (d.entregas as MesGestion['entregas']) || {}
              );
              return {
                id: docSnap.id,
                mes: mesNum,
                anio: anioNum,
                nombre: String(
                  d.nombre || `${MESES_NOMBRES[mesNum - 1] || 'Mes'} ${anioNum}`
                ),
                fechaLimite: d.fechaLimite ? String(d.fechaLimite) : undefined,
                creadoEn: String(d.creadoEn || ''),
                entregas,
              };
            })
            .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
          setState((prev) => ({ ...prev, mesesGestion: list }));
        },
        onSnapErr('meses')
      )
    );

    // 4. planificaciones
    unsubs.push(
      onSnapshot(
        collection(db, 'planificaciones'),
        (snap) => {
          const list: PlanificacionItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              const entregas = overlayPendingObs(
                'planificaciones',
                docSnap.id,
                (d.entregas as PlanificacionItem['entregas']) || {}
              );
              return {
                id: docSnap.id,
                nombre: String(d.nombre || ''),
                tipo: String(d.tipo || ''),
                fechaLimite: d.fechaLimite ? String(d.fechaLimite) : undefined,
                creadoEn: String(d.creadoEn || ''),
                entregas,
              };
            })
            .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
          setState((prev) => ({ ...prev, planificaciones: list }));
        },
        onSnapErr('planificaciones')
      )
    );

    // 5. areas
    unsubs.push(
      onSnapshot(
        collection(db, 'areas'),
        (snap) => {
          const list: AreaConocimiento[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                nombre: String(d.nombre || ''),
                color: String(d.color || '#1e3a8a'),
                jefeAreaId: String(d.jefeId || ''),
                participantesIds: Array.isArray(d.participantes)
                  ? (d.participantes as string[])
                  : [],
                creadoEn: String(d.creadoEn || ''),
              };
            })
            .sort((a, b) => (a.creadoEn || '').localeCompare(b.creadoEn || ''));
          setState((prev) => ({ ...prev, areasConocimiento: list }));
        },
        onSnapErr('areas')
      )
    );

    // 6. evaluaciones
    unsubs.push(
      onSnapshot(
        collection(db, 'evaluaciones'),
        (snap) => {
          const list: EvaluacionAreaItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              const entregas = overlayPendingObs(
                'evaluaciones',
                docSnap.id,
                (d.entregas as EvaluacionAreaItem['entregas']) || {}
              );
              return {
                id: docSnap.id,
                areaId: String(d.areaId || ''),
                nombre: String(d.nombre || ''),
                tipo: String(d.tipo || ''),
                fechaLimite: d.fechaLimite ? String(d.fechaLimite) : undefined,
                creadoEn: String(d.creadoEn || ''),
                grupoId: d.grupoId ? String(d.grupoId) : undefined,
                entregas,
              };
            })
            .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
          setState((prev) => ({ ...prev, evaluacionesArea: list }));
        },
        onSnapErr('evaluaciones')
      )
    );

    // 7. secciones_custom
    unsubs.push(
      onSnapshot(
        collection(db, 'secciones_custom'),
        (snap) => {
          const list = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              const entregas = overlayPendingObs(
                'secciones_custom',
                docSnap.id,
                (d.entregas as EvaluacionAreaItem['entregas']) || {}
              );
              return {
                id: docSnap.id,
                seccionId: String(d.seccionId || ''),
                nombre: String(d.nombre || ''),
                tipo: String(d.tipo || ''),
                fechaLimite: d.fechaLimite ? String(d.fechaLimite) : undefined,
                creadoEn: String(d.creadoEn || ''),
                entregas,
              };
            })
            .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
          setState((prev) => ({ ...prev, itemsPersonalizados: list }));
        },
        onSnapErr('secciones_custom')
      )
    );

    // 8. actas
    unsubs.push(
      onSnapshot(
        collection(db, 'actas'),
        (snap) => {
          const list: ActaEntregaRecepcion[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                numero: String(d.numero || ''),
                correlativo: Number(d.correlativo) || 1,
                anioLectivo: String(d.anioLectivo || ''),
                evaluacionId: d.evaluacionId ? String(d.evaluacionId) : undefined,
                grupoId: d.grupoId ? String(d.grupoId) : undefined,
                evaluacionNombre: String(d.evaluacionNombre || ''),
                evaluacionTipo: d.evaluacionTipo ? String(d.evaluacionTipo) : undefined,
                areaNombre: d.areaNombre ? String(d.areaNombre) : undefined,
                filtroCurso: d.filtroCurso ? String(d.filtroCurso) : undefined,
                filtroJornada: d.filtroJornada ? String(d.filtroJornada) : undefined,
                recibe: (d.recibe as ActaEntregaRecepcion['recibe']) || {
                  nombres: '',
                  cedula: '',
                  calidad: '',
                  cursoParalelo: '',
                },
                entrega: (d.entrega as ActaEntregaRecepcion['entrega']) || {
                  nombre: '',
                  cargo: '',
                  cedula: '',
                },
                fecha: String(d.fecha || ''),
                plazoDevolucion: d.plazoDevolucion ? String(d.plazoDevolucion) : undefined,
                observaciones: d.observaciones ? String(d.observaciones) : undefined,
                documentos: Array.isArray(d.documentos)
                  ? (d.documentos as ActaEntregaRecepcion['documentos'])
                  : [],
                creadoEn: String(d.creadoEn || ''),
                creadoPor: String(d.creadoPor || ''),
              };
            })
            .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
          setState((prev) => ({ ...prev, actas: list }));
        },
        onSnapErr('actas')
      )
    );

    // 8b. revisiones
    unsubs.push(
      onSnapshot(
        collection(db, 'revisiones'),
        (snap) => {
          const list: RevisionDocItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              const entregas = overlayPendingObs(
                'revisiones',
                docSnap.id,
                (d.entregas as RevisionDocItem['entregas']) || {}
              );
              return {
                id: docSnap.id,
                nombre: String(d.nombre || ''),
                tipo: String(d.tipo || ''),
                alcance: (d.alcance === 'area' ? 'area' : 'todos') as 'todos' | 'area',
                areaId: d.areaId ? String(d.areaId) : undefined,
                descripcion: d.descripcion ? String(d.descripcion) : undefined,
                criterios: Array.isArray(d.criterios)
                  ? (d.criterios as string[])
                  : undefined,
                fechaLimite: d.fechaLimite ? String(d.fechaLimite) : undefined,
                creadoEn: String(d.creadoEn || ''),
                entregas,
              };
            })
            .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
          setState((prev) => ({ ...prev, revisiones: list }));
        },
        onSnapErr('revisiones')
      )
    );

    // 8c. comunicados
    unsubs.push(
      onSnapshot(
        collection(db, 'comunicados'),
        (snap) => {
          const list: ComunicadoOficial[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                tipo: (d.tipo as TipoComunicadoOficial) || 'memorandum',
                numero: String(d.numero || ''),
                correlativo: Number(d.correlativo) || 1,
                anioLectivo: String(d.anioLectivo || ''),
                fecha: String(d.fecha || ''),
                ciudad: d.ciudad ? String(d.ciudad) : undefined,
                destinatarioTipo:
                  (d.destinatarioTipo as ComunicadoOficial['destinatarioTipo']) || 'todos',
                destinatariosIds: Array.isArray(d.destinatariosIds)
                  ? (d.destinatariosIds as string[])
                  : undefined,
                areaId: d.areaId ? String(d.areaId) : undefined,
                destinatarioResumen: String(d.destinatarioResumen || ''),
                destinatarioCargo: d.destinatarioCargo
                  ? String(d.destinatarioCargo)
                  : undefined,
                remitenteNombre: String(d.remitenteNombre || ''),
                remitenteCargo: String(d.remitenteCargo || ''),
                conCopia: d.conCopia ? String(d.conCopia) : undefined,
                asunto: String(d.asunto || ''),
                cuerpo: String(d.cuerpo || ''),
                despedida: d.despedida ? String(d.despedida) : undefined,
                incluirVistoBuenoRector: Boolean(d.incluirVistoBuenoRector),
                estadoDoc: (d.estadoDoc === 'borrador' ? 'borrador' : 'emitido') as
                  | 'borrador'
                  | 'emitido',
                creadoEn: String(d.creadoEn || ''),
                creadoPor: String(d.creadoPor || ''),
              };
            })
            .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
          setState((prev) => ({ ...prev, comunicados: list }));
        },
        onSnapErr('comunicados')
      )
    );

    // 9. usuarios (solo coordinador)
    if (usuario.rol === 'coordinador') {
      unsubs.push(
        onSnapshot(
          collection(db, 'usuarios'),
          (snap) => {
            const list: UsuarioPerfil[] = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                uid: docSnap.id,
                nombre: String(d.nombre || ''),
                email: String(d.email || ''),
                rol: (d.rol as RolUsuario) || 'lector',
                docenteId: d.docenteId ? String(d.docenteId) : undefined,
                activo: Boolean(d.activo),
              };
            });
            setUsuariosLista(list);
          },
          onSnapErr('usuarios')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUser, usuario?.activo, usuario?.rol, notify]);

  // Role helpers
  const isCoordinador = usuario?.rol === 'coordinador';
  const isLector = usuario?.rol === 'lector';

  const canEditArea = useCallback(
    (area: AreaConocimiento) => {
      if (!usuario) return false;
      if (usuario.rol === 'coordinador') return true;
      if (usuario.rol === 'jefe_area' && usuario.docenteId) {
        return area.jefeAreaId === usuario.docenteId;
      }
      return false;
    },
    [usuario]
  );

  const canEditRevision = useCallback(
    (rev: RevisionDocItem) => {
      if (!usuario) return false;
      if (usuario.rol === 'coordinador') return true;
      if (
        usuario.rol === 'jefe_area' &&
        usuario.docenteId &&
        rev.alcance === 'area' &&
        rev.areaId
      ) {
        const area = stateRef.current.areasConocimiento.find((a) => a.id === rev.areaId);
        return Boolean(area && area.jefeAreaId === usuario.docenteId);
      }
      return false;
    },
    [usuario]
  );

  // Auth Actions
  const signIn = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) {
      const msg = formatFirebaseErrorEs(error);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const sendResetPassword = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      throw new Error(formatFirebaseErrorEs(error));
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  // Usuarios CRUD
  const saveUsuario = useCallback(
    async (u: UsuarioPerfil) => {
      await runTrackedWrite(OperationType.WRITE, `usuarios/${u.uid}`, () =>
        setDoc(
          doc(db, 'usuarios', u.uid.trim()),
          {
            nombre: u.nombre.trim(),
            email: u.email.trim(),
            rol: u.rol,
            docenteId: u.docenteId || null,
            activo: u.activo,
          },
          { merge: true }
        )
      );
    },
    [runTrackedWrite]
  );

  const updateUsuario = useCallback(
    async (uid: string, patch: Partial<UsuarioPerfil>) => {
      await runTrackedWrite(OperationType.UPDATE, `usuarios/${uid}`, () =>
        updateDoc(doc(db, 'usuarios', uid), patch as Record<string, unknown>)
      );
    },
    [runTrackedWrite]
  );

  const deleteUsuario = useCallback(
    async (uid: string) => {
      await runTrackedWrite(OperationType.DELETE, `usuarios/${uid}`, () =>
        deleteDoc(doc(db, 'usuarios', uid))
      );
    },
    [runTrackedWrite]
  );

  // Docentes CRUD
  const loadInitialNomina = useCallback(async () => {
    return runTrackedWrite(OperationType.WRITE, 'docentes', async () => {
      return loadInitialNominaToFirestore();
    });
  }, [runTrackedWrite]);

  const addDocente = useCallback(
    async (d: Omit<Docente, 'id'>) => {
      const docId = d.cedula.trim() || `doc-${Date.now()}`;
      await runTrackedWrite(OperationType.CREATE, `docentes/${docId}`, () =>
        setDoc(doc(db, 'docentes', docId), mapDocenteToFirestore(d))
      );
    },
    [runTrackedWrite]
  );

  const updateDocente = useCallback(
    async (id: string, patch: Partial<Docente>) => {
      const firestorePatch: Record<string, unknown> = {};
      if (patch.numero !== undefined) firestorePatch.numero = patch.numero;
      if (patch.cedula !== undefined) firestorePatch.cedula = patch.cedula;
      if (patch.apellidosNombres !== undefined) firestorePatch.nombres = patch.apellidosNombres;
      if (patch.titulo !== undefined) firestorePatch.titulo = patch.titulo;
      if (patch.jornada !== undefined) firestorePatch.jornada = patch.jornada;
      if (patch.correo !== undefined) firestorePatch.correo = patch.correo;
      if (patch.celular !== undefined) firestorePatch.celular = patch.celular;
      if (patch.estado !== undefined) firestorePatch.activo = patch.estado === 'Activo';
      if (patch.esAutoridad !== undefined) firestorePatch.esAutoridad = patch.esAutoridad;
      if (patch.cargoAutoridad !== undefined)
        firestorePatch.cargoAutoridad = patch.cargoAutoridad;
      if (patch.areas !== undefined) firestorePatch.areas = patch.areas;
      if (patch.cursos !== undefined) firestorePatch.cursos = patch.cursos;

      await runTrackedWrite(OperationType.UPDATE, `docentes/${id}`, () =>
        updateDoc(doc(db, 'docentes', id), firestorePatch)
      );
    },
    [runTrackedWrite]
  );

  const deleteDocente = useCallback(
    async (id: string) => {
      await runTrackedWrite(OperationType.DELETE, `docentes/${id}`, () =>
        deleteDoc(doc(db, 'docentes', id))
      );
    },
    [runTrackedWrite]
  );

  const importDocentes = useCallback(
    async (items: Omit<Docente, 'id'>[]) => {
      await runTrackedWrite(OperationType.WRITE, 'docentes', async () => {
        const CHUNK = 400;
        for (let i = 0; i < items.length; i += CHUNK) {
          const batch = writeBatch(db);
          items.slice(i, i + CHUNK).forEach((item, idx) => {
            const docId = item.cedula.trim() || `doc-imp-${Date.now()}-${i + idx}`;
            batch.set(doc(db, 'docentes', docId), mapDocenteToFirestore(item), {
              merge: true,
            });
          });
          await batch.commit();
        }
      });
    },
    [runTrackedWrite]
  );

  // Debounced dot-notation helper for observaciones (600 ms)
  const scheduleDebouncedUpdate = useCallback(
    (colName: string, docId: string, docenteId: string, obsText: string) => {
      const obsKey = `${colName}/${docId}/${docenteId}`;
      const timerKey = `${obsKey}/obs`;
      pendingObsRef.current.set(obsKey, obsText);

      const existingTimer = debounceTimersRef.current.get(timerKey);
      if (existingTimer) clearTimeout(existingTimer);

      setSyncStatus('saving');
      setLastSyncError(null);
      const timer = setTimeout(() => {
        debounceTimersRef.current.delete(timerKey);
        runTrackedWrite(OperationType.UPDATE, `${colName}/${docId}`, () =>
          updateDoc(doc(db, colName, docId), {
            [`entregas.${docenteId}.observacion`]: obsText,
          })
        )
          .then(() => {
            if (pendingObsRef.current.get(obsKey) === obsText) {
              pendingObsRef.current.delete(obsKey);
            }
          })
          .catch(() => {
            // Handled inside runTrackedWrite
          });
      }, 600);

      debounceTimersRef.current.set(timerKey, timer);
    },
    [runTrackedWrite]
  );

  // Gestión Participativa Mensual
  const addMesGestion = useCallback(
    async (mes: number, anio: number, fechaLimite?: string) => {
      const id = `mes-${anio}-${String(mes).padStart(2, '0')}-${Date.now()}`;
      const nombre = `${MESES_NOMBRES[mes - 1] || 'Mes'} ${anio}`;
      await runTrackedWrite(OperationType.CREATE, `meses/${id}`, () =>
        setDoc(doc(db, 'meses', id), {
          mes,
          anio,
          nombre,
          fechaLimite: fechaLimite || null,
          creadoEn: new Date().toISOString(),
          entregas: {},
        })
      );
      return id;
    },
    [runTrackedWrite]
  );

  const deleteMesGestion = useCallback(
    async (mesId: string) => {
      await runTrackedWrite(OperationType.DELETE, `meses/${mesId}`, () =>
        deleteDoc(doc(db, 'meses', mesId))
      );
    },
    [runTrackedWrite]
  );

  const setEntregaGestion = useCallback(
    (
      mesId: string,
      docenteId: string,
      patch: { entregado?: boolean; observacion?: string }
    ) => {
      const today = getTodayISO();
      const targetMes = stateRef.current.mesesGestion.find((m) => m.id === mesId);
      const cur = targetMes?.entregas[docenteId] || {
        entregado: false,
        observacion: '',
        fecha: '',
      };
      const nextEntregado =
        patch.entregado !== undefined ? patch.entregado : cur.entregado;
      const nextFecha =
        patch.entregado === true
          ? cur.fecha || today
          : patch.entregado === false
          ? ''
          : cur.fecha;
      const nextObs = patch.observacion !== undefined ? patch.observacion : cur.observacion;

      setState((prev) => ({
        ...prev,
        mesesGestion: prev.mesesGestion.map((m) =>
          m.id !== mesId
            ? m
            : {
                ...m,
                entregas: {
                  ...m.entregas,
                  [docenteId]: {
                    entregado: nextEntregado,
                    fecha: nextFecha,
                    observacion: nextObs,
                  },
                },
              }
        ),
      }));

      if (patch.entregado !== undefined) {
        const updatePayload: Record<string, unknown> = {
          [`entregas.${docenteId}.entregado`]: nextEntregado,
          [`entregas.${docenteId}.fecha`]: nextFecha,
        };
        runTrackedWrite(OperationType.UPDATE, `meses/${mesId}`, () =>
          updateDoc(doc(db, 'meses', mesId), updatePayload)
        ).catch(() => {});
      }

      if (patch.observacion !== undefined) {
        scheduleDebouncedUpdate('meses', mesId, docenteId, patch.observacion);
      }
    },
    [runTrackedWrite, scheduleDebouncedUpdate]
  );

  const batchSetGestion = useCallback(
    async (mesId: string, docenteIds: string[], entregado: boolean) => {
      const today = getTodayISO();
      const payload: Record<string, unknown> = {};
      docenteIds.forEach((docId) => {
        payload[`entregas.${docId}.entregado`] = entregado;
        payload[`entregas.${docId}.fecha`] = entregado ? today : '';
      });
      await runTrackedWrite(OperationType.UPDATE, `meses/${mesId}`, () =>
        updateDoc(doc(db, 'meses', mesId), payload)
      );
    },
    [runTrackedWrite]
  );

  // Planificaciones
  const addPlanificacion = useCallback(
    async (nombre: string, tipo: string, fechaLimite?: string) => {
      const id = `plan-${Date.now()}`;
      await runTrackedWrite(OperationType.CREATE, `planificaciones/${id}`, () =>
        setDoc(doc(db, 'planificaciones', id), {
          nombre: nombre.trim(),
          tipo,
          fechaLimite: fechaLimite || null,
          creadoEn: new Date().toISOString(),
          entregas: {},
        })
      );
      return id;
    },
    [runTrackedWrite]
  );

  const updatePlanificacion = useCallback(
    async (id: string, patch: Partial<PlanificacionItem>) => {
      await runTrackedWrite(OperationType.UPDATE, `planificaciones/${id}`, () =>
        updateDoc(doc(db, 'planificaciones', id), {
          ...(patch.nombre !== undefined ? { nombre: patch.nombre } : {}),
          ...(patch.tipo !== undefined ? { tipo: patch.tipo } : {}),
          ...(patch.fechaLimite !== undefined
            ? { fechaLimite: patch.fechaLimite || null }
            : {}),
        })
      );
    },
    [runTrackedWrite]
  );

  const deletePlanificacion = useCallback(
    async (id: string) => {
      await runTrackedWrite(OperationType.DELETE, `planificaciones/${id}`, () =>
        deleteDoc(doc(db, 'planificaciones', id))
      );
    },
    [runTrackedWrite]
  );

  const setEntregaPlanificacion = useCallback(
    (
      planificacionId: string,
      docenteId: string,
      patch: { entregado?: boolean; estadoNombre?: string; observacion?: string }
    ) => {
      const today = getTodayISO();
      const defaultEstado = stateRef.current.listas.estadosEntrega[0]?.nombre || 'Aprobado';
      const targetPlan = stateRef.current.planificaciones.find(
        (p) => p.id === planificacionId
      );
      const cur = targetPlan?.entregas[docenteId] || {
        entregado: false,
        estado: '',
        observacion: '',
        fecha: '',
      };

      const nextEntregado =
        patch.entregado !== undefined ? patch.entregado : cur.entregado;
      let nextEstado =
        patch.estadoNombre !== undefined ? patch.estadoNombre : cur.estado;
      let nextFecha = cur.fecha;

      if (patch.entregado === true) {
        nextFecha = cur.fecha || today;
        if (!nextEstado) nextEstado = defaultEstado;
      } else if (patch.entregado === false) {
        nextFecha = '';
        nextEstado = '';
      }
      const nextObs = patch.observacion !== undefined ? patch.observacion : cur.observacion;

      setState((prev) => ({
        ...prev,
        planificaciones: prev.planificaciones.map((p) =>
          p.id !== planificacionId
            ? p
            : {
                ...p,
                entregas: {
                  ...p.entregas,
                  [docenteId]: {
                    entregado: nextEntregado,
                    estado: nextEstado,
                    fecha: nextFecha,
                    observacion: nextObs,
                  },
                },
              }
        ),
      }));

      if (patch.entregado !== undefined || patch.estadoNombre !== undefined) {
        const updatePayload: Record<string, unknown> = {};
        if (patch.entregado !== undefined) {
          updatePayload[`entregas.${docenteId}.entregado`] = nextEntregado;
          updatePayload[`entregas.${docenteId}.fecha`] = nextFecha;
          updatePayload[`entregas.${docenteId}.estado`] = nextEstado;
        } else if (patch.estadoNombre !== undefined) {
          updatePayload[`entregas.${docenteId}.estado`] = nextEstado;
        }

        runTrackedWrite(OperationType.UPDATE, `planificaciones/${planificacionId}`, () =>
          updateDoc(doc(db, 'planificaciones', planificacionId), updatePayload)
        ).catch(() => {});
      }

      if (patch.observacion !== undefined) {
        scheduleDebouncedUpdate(
          'planificaciones',
          planificacionId,
          docenteId,
          patch.observacion
        );
      }
    },
    [runTrackedWrite, scheduleDebouncedUpdate]
  );

  const batchSetPlanificacion = useCallback(
    async (planificacionId: string, docenteIds: string[], entregado: boolean) => {
      const today = getTodayISO();
      const defaultEstado = stateRef.current.listas.estadosEntrega[0]?.nombre || 'Aprobado';
      const payload: Record<string, unknown> = {};
      docenteIds.forEach((docId) => {
        payload[`entregas.${docId}.entregado`] = entregado;
        payload[`entregas.${docId}.fecha`] = entregado ? today : '';
        payload[`entregas.${docId}.estado`] = entregado ? defaultEstado : '';
      });
      await runTrackedWrite(OperationType.UPDATE, `planificaciones/${planificacionId}`, () =>
        updateDoc(doc(db, 'planificaciones', planificacionId), payload)
      );
    },
    [runTrackedWrite]
  );

  // Áreas y Evaluaciones
  const addAreaConocimiento = useCallback(
    async (area: Omit<AreaConocimiento, 'id' | 'creadoEn'>) => {
      const id = `area-${Date.now()}`;
      const participantes =
        area.jefeAreaId && !area.participantesIds.includes(area.jefeAreaId)
          ? [area.jefeAreaId, ...area.participantesIds]
          : area.participantesIds;

      await runTrackedWrite(OperationType.CREATE, `areas/${id}`, () =>
        setDoc(doc(db, 'areas', id), {
          nombre: area.nombre.trim(),
          color: area.color,
          jefeId: area.jefeAreaId || '',
          participantes,
          creadoEn: new Date().toISOString(),
        })
      );
      return id;
    },
    [runTrackedWrite]
  );

  const updateAreaConocimiento = useCallback(
    async (id: string, patch: Partial<AreaConocimiento>) => {
      const current = stateRef.current.areasConocimiento.find((a) => a.id === id);
      const nextJefe = patch.jefeAreaId !== undefined ? patch.jefeAreaId : current?.jefeAreaId || '';
      let nextParts =
        patch.participantesIds !== undefined
          ? [...patch.participantesIds]
          : [...(current?.participantesIds || [])];
      if (nextJefe && !nextParts.includes(nextJefe)) {
        nextParts = [nextJefe, ...nextParts];
      }

      await runTrackedWrite(OperationType.UPDATE, `areas/${id}`, () =>
        updateDoc(doc(db, 'areas', id), {
          ...(patch.nombre !== undefined ? { nombre: patch.nombre.trim() } : {}),
          ...(patch.color !== undefined ? { color: patch.color } : {}),
          jefeId: nextJefe,
          participantes: nextParts,
        })
      );
    },
    [runTrackedWrite]
  );

  const deleteAreaConocimiento = useCallback(
    async (id: string) => {
      await runTrackedWrite(OperationType.DELETE, `areas/${id}`, async () => {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'areas', id));
        stateRef.current.evaluacionesArea
          .filter((ev) => ev.areaId === id)
          .forEach((ev) => batch.delete(doc(db, 'evaluaciones', ev.id)));
        await batch.commit();
      });
    },
    [runTrackedWrite]
  );

  const addEvaluacionArea = useCallback(
    async (ev: Omit<EvaluacionAreaItem, 'id' | 'creadoEn'>) => {
      const id = `eval-${Date.now()}`;
      await runTrackedWrite(OperationType.CREATE, `evaluaciones/${id}`, () =>
        setDoc(doc(db, 'evaluaciones', id), {
          areaId: ev.areaId,
          nombre: ev.nombre.trim(),
          tipo: ev.tipo,
          fechaLimite: ev.fechaLimite || null,
          creadoEn: new Date().toISOString(),
          grupoId: ev.grupoId || null,
          entregas: {},
        })
      );
      return id;
    },
    [runTrackedWrite]
  );

  const createEvaluacionesBatch = useCallback(
    async (params: {
      areaIds: string[];
      nombre: string;
      tipo: string;
      fechaLimite?: string;
      isGeneral?: boolean;
    }) => {
      const uniqueAreaIds = Array.from(new Set(params.areaIds.filter(Boolean)));
      if (uniqueAreaIds.length === 0) {
        return { grupoId: undefined, createdIds: [] as string[] };
      }

      const now = Date.now();
      const shouldSetGrupo = Boolean(params.isGeneral) || uniqueAreaIds.length > 1;
      const grupoId = shouldSetGrupo ? `grp-${now}` : undefined;
      const creadoEn = new Date(now).toISOString();
      const createdIds: string[] = [];

      await runTrackedWrite(OperationType.CREATE, 'evaluaciones', async () => {
        const CHUNK = 450;
        for (let i = 0; i < uniqueAreaIds.length; i += CHUNK) {
          const batch = writeBatch(db);
          uniqueAreaIds.slice(i, i + CHUNK).forEach((areaId, idx) => {
            const evalId = `eval-${now}-${i + idx}`;
            createdIds.push(evalId);
            batch.set(doc(db, 'evaluaciones', evalId), {
              areaId,
              nombre: params.nombre.trim(),
              tipo: params.tipo,
              fechaLimite: params.fechaLimite || null,
              creadoEn,
              grupoId: grupoId || null,
              entregas: {},
            });
          });
          await batch.commit();
        }
      });

      return { grupoId, createdIds };
    },
    [runTrackedWrite]
  );

  const updateEvaluacionArea = useCallback(
    async (id: string, patch: Partial<EvaluacionAreaItem>) => {
      await runTrackedWrite(OperationType.UPDATE, `evaluaciones/${id}`, () =>
        updateDoc(doc(db, 'evaluaciones', id), {
          ...(patch.nombre !== undefined ? { nombre: patch.nombre.trim() } : {}),
          ...(patch.tipo !== undefined ? { tipo: patch.tipo } : {}),
          ...(patch.fechaLimite !== undefined
            ? { fechaLimite: patch.fechaLimite || null }
            : {}),
        })
      );
    },
    [runTrackedWrite]
  );

  const updateEvaluacionGrupo = useCallback(
    async (grupoId: string, patch: Partial<EvaluacionAreaItem>) => {
      const targets = stateRef.current.evaluacionesArea.filter(
        (ev) => ev.grupoId === grupoId
      );
      if (targets.length === 0) return;

      const updatePayload: Record<string, unknown> = {
        ...(patch.nombre !== undefined ? { nombre: patch.nombre.trim() } : {}),
        ...(patch.tipo !== undefined ? { tipo: patch.tipo } : {}),
        ...(patch.fechaLimite !== undefined
          ? { fechaLimite: patch.fechaLimite || null }
          : {}),
      };

      await runTrackedWrite(OperationType.UPDATE, `evaluaciones/grupo/${grupoId}`, async () => {
        const CHUNK = 450;
        for (let i = 0; i < targets.length; i += CHUNK) {
          const batch = writeBatch(db);
          targets.slice(i, i + CHUNK).forEach((ev) => {
            batch.update(doc(db, 'evaluaciones', ev.id), updatePayload);
          });
          await batch.commit();
        }
      });
    },
    [runTrackedWrite]
  );

  const deleteEvaluacionArea = useCallback(
    async (id: string) => {
      await runTrackedWrite(OperationType.DELETE, `evaluaciones/${id}`, () =>
        deleteDoc(doc(db, 'evaluaciones', id))
      );
    },
    [runTrackedWrite]
  );

  const deleteEvaluacionGrupo = useCallback(
    async (grupoId: string) => {
      const targets = stateRef.current.evaluacionesArea.filter(
        (ev) => ev.grupoId === grupoId
      );
      if (targets.length === 0) return;

      await runTrackedWrite(OperationType.DELETE, `evaluaciones/grupo/${grupoId}`, async () => {
        const CHUNK = 450;
        for (let i = 0; i < targets.length; i += CHUNK) {
          const batch = writeBatch(db);
          targets.slice(i, i + CHUNK).forEach((ev) => {
            batch.delete(doc(db, 'evaluaciones', ev.id));
          });
          await batch.commit();
        }
      });
    },
    [runTrackedWrite]
  );

  const addExistingGruposToArea = useCallback(
    async (areaId: string, grupoIds: string[]) => {
      const existingGroupIds = new Set(
        stateRef.current.evaluacionesArea
          .filter((ev) => ev.areaId === areaId && ev.grupoId)
          .map((ev) => ev.grupoId as string)
      );

      const toAdd = grupoIds
        .filter((gid) => !existingGroupIds.has(gid))
        .map((gid) => stateRef.current.evaluacionesArea.find((ev) => ev.grupoId === gid))
        .filter((ev): ev is EvaluacionAreaItem => Boolean(ev));

      if (toAdd.length === 0) return 0;

      const now = Date.now();
      await runTrackedWrite(OperationType.CREATE, `evaluaciones/area/${areaId}`, async () => {
        const CHUNK = 450;
        for (let i = 0; i < toAdd.length; i += CHUNK) {
          const batch = writeBatch(db);
          toAdd.slice(i, i + CHUNK).forEach((tpl, idx) => {
            const evalId = `eval-${now}-${i + idx}`;
            batch.set(doc(db, 'evaluaciones', evalId), {
              areaId,
              nombre: tpl.nombre,
              tipo: tpl.tipo,
              fechaLimite: tpl.fechaLimite || null,
              creadoEn: new Date(now + i + idx).toISOString(),
              grupoId: tpl.grupoId || null,
              entregas: {},
            });
          });
          await batch.commit();
        }
      });

      return toAdd.length;
    },
    [runTrackedWrite]
  );

  const setEntregaEvaluacion = useCallback(
    (
      evaluacionId: string,
      _areaId: string,
      docenteId: string,
      patch: { entregado?: boolean; estadoNombre?: string; observacion?: string }
    ) => {
      const today = getTodayISO();
      const defaultEstado = stateRef.current.listas.estadosEntrega[0]?.nombre || 'Aprobado';
      const targetEv = stateRef.current.evaluacionesArea.find((ev) => ev.id === evaluacionId);
      const cur = targetEv?.entregas[docenteId] || {
        entregado: false,
        estado: '',
        observacion: '',
        fecha: '',
      };

      const nextEntregado =
        patch.entregado !== undefined ? patch.entregado : cur.entregado;
      let nextEstado =
        patch.estadoNombre !== undefined ? patch.estadoNombre : cur.estado;
      let nextFecha = cur.fecha;

      if (patch.entregado === true) {
        nextFecha = cur.fecha || today;
        if (!nextEstado) nextEstado = defaultEstado;
      } else if (patch.entregado === false) {
        nextFecha = '';
        nextEstado = '';
      }
      const nextObs = patch.observacion !== undefined ? patch.observacion : cur.observacion;

      setState((prev) => ({
        ...prev,
        evaluacionesArea: prev.evaluacionesArea.map((ev) =>
          ev.id !== evaluacionId
            ? ev
            : {
                ...ev,
                entregas: {
                  ...ev.entregas,
                  [docenteId]: {
                    entregado: nextEntregado,
                    estado: nextEstado,
                    fecha: nextFecha,
                    observacion: nextObs,
                  },
                },
              }
        ),
      }));

      if (patch.entregado !== undefined || patch.estadoNombre !== undefined) {
        const updatePayload: Record<string, unknown> = {};
        if (patch.entregado !== undefined) {
          updatePayload[`entregas.${docenteId}.entregado`] = nextEntregado;
          updatePayload[`entregas.${docenteId}.fecha`] = nextFecha;
          updatePayload[`entregas.${docenteId}.estado`] = nextEstado;
        } else if (patch.estadoNombre !== undefined) {
          updatePayload[`entregas.${docenteId}.estado`] = nextEstado;
        }

        runTrackedWrite(OperationType.UPDATE, `evaluaciones/${evaluacionId}`, () =>
          updateDoc(doc(db, 'evaluaciones', evaluacionId), updatePayload)
        ).catch(() => {});
      }

      if (patch.observacion !== undefined) {
        scheduleDebouncedUpdate('evaluaciones', evaluacionId, docenteId, patch.observacion);
      }
    },
    [runTrackedWrite, scheduleDebouncedUpdate]
  );

  const batchSetEvaluacion = useCallback(
    async (
      evaluacionId: string,
      _areaId: string,
      docenteIds: string[],
      entregado: boolean
    ) => {
      const today = getTodayISO();
      const defaultEstado = stateRef.current.listas.estadosEntrega[0]?.nombre || 'Aprobado';
      const payload: Record<string, unknown> = {};
      docenteIds.forEach((docId) => {
        payload[`entregas.${docId}.entregado`] = entregado;
        payload[`entregas.${docId}.fecha`] = entregado ? today : '';
        payload[`entregas.${docId}.estado`] = entregado ? defaultEstado : '';
      });
      await runTrackedWrite(OperationType.UPDATE, `evaluaciones/${evaluacionId}`, () =>
        updateDoc(doc(db, 'evaluaciones', evaluacionId), payload)
      );
    },
    [runTrackedWrite]
  );

  // Secciones personalizadas
  const addItemPersonalizado = useCallback(
    async (seccionId: string, nombre: string, tipo: string, fechaLimite?: string) => {
      const id = `item-${Date.now()}`;
      await runTrackedWrite(OperationType.CREATE, `secciones_custom/${id}`, () =>
        setDoc(doc(db, 'secciones_custom', id), {
          seccionId,
          nombre: nombre.trim(),
          tipo,
          fechaLimite: fechaLimite || null,
          creadoEn: new Date().toISOString(),
          entregas: {},
        })
      );
      return id;
    },
    [runTrackedWrite]
  );

  const deleteItemPersonalizado = useCallback(
    async (id: string) => {
      await runTrackedWrite(OperationType.DELETE, `secciones_custom/${id}`, () =>
        deleteDoc(doc(db, 'secciones_custom', id))
      );
    },
    [runTrackedWrite]
  );

  const setEntregaPersonalizada = useCallback(
    (
      _seccionId: string,
      itemId: string,
      docenteId: string,
      patch: { entregado?: boolean; estadoNombre?: string; observacion?: string }
    ) => {
      const today = getTodayISO();
      const defaultEstado = stateRef.current.listas.estadosEntrega[0]?.nombre || 'Aprobado';
      const targetItem = stateRef.current.itemsPersonalizados.find((it) => it.id === itemId);
      const cur = targetItem?.entregas[docenteId] || {
        entregado: false,
        estado: '',
        observacion: '',
        fecha: '',
      };

      const nextEntregado =
        patch.entregado !== undefined ? patch.entregado : cur.entregado;
      let nextEstado =
        patch.estadoNombre !== undefined ? patch.estadoNombre : cur.estado;
      let nextFecha = cur.fecha;

      if (patch.entregado === true) {
        nextFecha = cur.fecha || today;
        if (!nextEstado) nextEstado = defaultEstado;
      } else if (patch.entregado === false) {
        nextFecha = '';
        nextEstado = '';
      }
      const nextObs = patch.observacion !== undefined ? patch.observacion : cur.observacion;

      setState((prev) => ({
        ...prev,
        itemsPersonalizados: prev.itemsPersonalizados.map((it) =>
          it.id !== itemId
            ? it
            : {
                ...it,
                entregas: {
                  ...it.entregas,
                  [docenteId]: {
                    entregado: nextEntregado,
                    estado: nextEstado,
                    fecha: nextFecha,
                    observacion: nextObs,
                  },
                },
              }
        ),
      }));

      if (patch.entregado !== undefined || patch.estadoNombre !== undefined) {
        const updatePayload: Record<string, unknown> = {};
        if (patch.entregado !== undefined) {
          updatePayload[`entregas.${docenteId}.entregado`] = nextEntregado;
          updatePayload[`entregas.${docenteId}.fecha`] = nextFecha;
          updatePayload[`entregas.${docenteId}.estado`] = nextEstado;
        } else if (patch.estadoNombre !== undefined) {
          updatePayload[`entregas.${docenteId}.estado`] = nextEstado;
        }

        runTrackedWrite(OperationType.UPDATE, `secciones_custom/${itemId}`, () =>
          updateDoc(doc(db, 'secciones_custom', itemId), updatePayload)
        ).catch(() => {});
      }

      if (patch.observacion !== undefined) {
        scheduleDebouncedUpdate('secciones_custom', itemId, docenteId, patch.observacion);
      }
    },
    [runTrackedWrite, scheduleDebouncedUpdate]
  );

  const batchSetPersonalizada = useCallback(
    async (
      _seccionId: string,
      itemId: string,
      docenteIds: string[],
      entregado: boolean
    ) => {
      const today = getTodayISO();
      const defaultEstado = stateRef.current.listas.estadosEntrega[0]?.nombre || 'Aprobado';
      const payload: Record<string, unknown> = {};
      docenteIds.forEach((docId) => {
        payload[`entregas.${docId}.entregado`] = entregado;
        payload[`entregas.${docId}.fecha`] = entregado ? today : '';
        payload[`entregas.${docId}.estado`] = entregado ? defaultEstado : '';
      });
      await runTrackedWrite(OperationType.UPDATE, `secciones_custom/${itemId}`, () =>
        updateDoc(doc(db, 'secciones_custom', itemId), payload)
      );
    },
    [runTrackedWrite]
  );

  // Actas de Entrega-Recepción
  const createActa = useCallback(
    async (
      payload: Omit<
        ActaEntregaRecepcion,
        'id' | 'numero' | 'correlativo' | 'anioLectivo' | 'creadoEn' | 'creadoPor'
      >
    ): Promise<ActaEntregaRecepcion> => {
      const anioLectivo = (stateRef.current.institucion.anioLectivo || '2026 - 2027').trim();
      const sameYearActas = stateRef.current.actas.filter(
        (a) => (a.anioLectivo || '').trim() === anioLectivo
      );
      const maxCorrelativo = sameYearActas.reduce(
        (max, a) => Math.max(max, Number(a.correlativo) || 0),
        sameYearActas.length
      );
      const correlativo = maxCorrelativo + 1;
      const numFormatted = String(correlativo).padStart(3, '0');
      const numero = `ACTA N° ${numFormatted}-${anioLectivo}`;
      const nowIso = new Date().toISOString();
      const id = `acta-${Date.now()}`;
      const creadoPor = usuario?.email || usuario?.nombre || firebaseUser?.uid || '';

      const acta: ActaEntregaRecepcion = {
        id,
        numero,
        correlativo,
        anioLectivo,
        evaluacionId: payload.evaluacionId,
        grupoId: payload.grupoId,
        evaluacionNombre: payload.evaluacionNombre,
        evaluacionTipo: payload.evaluacionTipo,
        areaNombre: payload.areaNombre,
        filtroCurso: payload.filtroCurso,
        filtroJornada: payload.filtroJornada,
        recibe: payload.recibe,
        entrega: payload.entrega,
        fecha: payload.fecha,
        plazoDevolucion: payload.plazoDevolucion,
        observaciones: payload.observaciones,
        documentos: payload.documentos,
        creadoEn: nowIso,
        creadoPor,
      };

      await runTrackedWrite(OperationType.CREATE, `actas/${id}`, () =>
        setDoc(doc(db, 'actas', id), {
          numero: acta.numero,
          correlativo: acta.correlativo,
          anioLectivo: acta.anioLectivo,
          evaluacionId: acta.evaluacionId || null,
          grupoId: acta.grupoId || null,
          evaluacionNombre: acta.evaluacionNombre,
          evaluacionTipo: acta.evaluacionTipo || null,
          areaNombre: acta.areaNombre || null,
          filtroCurso: acta.filtroCurso || null,
          filtroJornada: acta.filtroJornada || null,
          recibe: acta.recibe,
          entrega: acta.entrega,
          fecha: acta.fecha,
          plazoDevolucion: acta.plazoDevolucion || null,
          observaciones: acta.observaciones || '',
          documentos: acta.documentos,
          creadoEn: acta.creadoEn,
          creadoPor: acta.creadoPor,
        })
      );

      return acta;
    },
    [firebaseUser?.uid, runTrackedWrite, usuario?.email, usuario?.nombre]
  );

  const deleteActa = useCallback(
    async (actaId: string) => {
      await runTrackedWrite(OperationType.DELETE, `actas/${actaId}`, () =>
        deleteDoc(doc(db, 'actas', actaId))
      );
    },
    [runTrackedWrite]
  );

  // Documentos de Revisión
  const addRevision = useCallback(
    async (payload: {
      nombre: string;
      tipo: string;
      alcance: 'todos' | 'area';
      areaId?: string;
      descripcion?: string;
      criterios?: string[];
      fechaLimite?: string;
    }) => {
      const id = `rev-${Date.now()}`;
      const cleanCriterios = (payload.criterios || [])
        .map((c) => c.trim())
        .filter(Boolean);
      await runTrackedWrite(OperationType.CREATE, `revisiones/${id}`, () =>
        setDoc(doc(db, 'revisiones', id), {
          nombre: payload.nombre.trim(),
          tipo: payload.tipo,
          alcance: payload.alcance,
          areaId: payload.alcance === 'area' ? payload.areaId || null : null,
          descripcion: payload.descripcion?.trim() || '',
          criterios: cleanCriterios,
          fechaLimite: payload.fechaLimite || null,
          creadoEn: new Date().toISOString(),
          entregas: {},
        })
      );
      return id;
    },
    [runTrackedWrite]
  );

  const updateRevision = useCallback(
    async (id: string, patch: Partial<RevisionDocItem>) => {
      const updatePayload: Record<string, unknown> = {};
      if (patch.nombre !== undefined) updatePayload.nombre = patch.nombre.trim();
      if (patch.tipo !== undefined) updatePayload.tipo = patch.tipo;
      if (patch.alcance !== undefined) updatePayload.alcance = patch.alcance;
      if (patch.areaId !== undefined || patch.alcance !== undefined) {
        const nextAlcance =
          patch.alcance !== undefined
            ? patch.alcance
            : stateRef.current.revisiones.find((r) => r.id === id)?.alcance || 'todos';
        updatePayload.areaId = nextAlcance === 'area' ? patch.areaId || null : null;
      }
      if (patch.descripcion !== undefined)
        updatePayload.descripcion = patch.descripcion.trim();
      if (patch.criterios !== undefined) {
        updatePayload.criterios = patch.criterios.map((c) => c.trim()).filter(Boolean);
      }
      if (patch.fechaLimite !== undefined) {
        updatePayload.fechaLimite = patch.fechaLimite || null;
      }

      await runTrackedWrite(OperationType.UPDATE, `revisiones/${id}`, () =>
        updateDoc(doc(db, 'revisiones', id), updatePayload)
      );
    },
    [runTrackedWrite]
  );

  const deleteRevision = useCallback(
    async (id: string) => {
      await runTrackedWrite(OperationType.DELETE, `revisiones/${id}`, () =>
        deleteDoc(doc(db, 'revisiones', id))
      );
    },
    [runTrackedWrite]
  );

  const setEntregaRevision = useCallback(
    (
      revisionId: string,
      docenteId: string,
      patch: {
        entregado?: boolean;
        estadoNombre?: string;
        observacion?: string;
        criterioKey?: string;
        criterioVal?: boolean;
      }
    ) => {
      const today = getTodayISO();
      const defaultEstado = stateRef.current.listas.estadosEntrega[0]?.nombre || 'Aprobado';
      const targetRev = stateRef.current.revisiones.find((r) => r.id === revisionId);
      const cur = targetRev?.entregas[docenteId] || {
        entregado: false,
        estado: '',
        observacion: '',
        fecha: '',
        criteriosCumplidos: {},
      };

      const nextEntregado =
        patch.entregado !== undefined ? patch.entregado : cur.entregado;
      let nextEstado =
        patch.estadoNombre !== undefined ? patch.estadoNombre : cur.estado;
      let nextFecha = cur.fecha;

      if (patch.entregado === true) {
        nextFecha = cur.fecha || today;
        if (!nextEstado) nextEstado = defaultEstado;
      } else if (patch.entregado === false) {
        nextFecha = '';
        nextEstado = '';
      }
      const nextObs = patch.observacion !== undefined ? patch.observacion : cur.observacion;
      const nextCriterios = { ...(cur.criteriosCumplidos || {}) };
      if (patch.criterioKey !== undefined && patch.criterioVal !== undefined) {
        nextCriterios[patch.criterioKey] = patch.criterioVal;
      }

      setState((prev) => ({
        ...prev,
        revisiones: prev.revisiones.map((r) =>
          r.id !== revisionId
            ? r
            : {
                ...r,
                entregas: {
                  ...r.entregas,
                  [docenteId]: {
                    entregado: nextEntregado,
                    estado: nextEstado,
                    fecha: nextFecha,
                    observacion: nextObs,
                    criteriosCumplidos: nextCriterios,
                  },
                },
              }
        ),
      }));

      if (
        patch.entregado !== undefined ||
        patch.estadoNombre !== undefined ||
        patch.criterioKey !== undefined
      ) {
        const updatePayload: Record<string, unknown> = {};
        if (patch.entregado !== undefined) {
          updatePayload[`entregas.${docenteId}.entregado`] = nextEntregado;
          updatePayload[`entregas.${docenteId}.fecha`] = nextFecha;
          updatePayload[`entregas.${docenteId}.estado`] = nextEstado;
        } else if (patch.estadoNombre !== undefined) {
          updatePayload[`entregas.${docenteId}.estado`] = nextEstado;
        }
        if (patch.criterioKey !== undefined && patch.criterioVal !== undefined) {
          updatePayload[`entregas.${docenteId}.criteriosCumplidos`] = nextCriterios;
        }

        runTrackedWrite(OperationType.UPDATE, `revisiones/${revisionId}`, () =>
          updateDoc(doc(db, 'revisiones', revisionId), updatePayload)
        ).catch(() => {});
      }

      if (patch.observacion !== undefined) {
        scheduleDebouncedUpdate('revisiones', revisionId, docenteId, patch.observacion);
      }
    },
    [runTrackedWrite, scheduleDebouncedUpdate]
  );

  const batchSetRevision = useCallback(
    async (revisionId: string, docenteIds: string[], entregado: boolean) => {
      const today = getTodayISO();
      const defaultEstado = stateRef.current.listas.estadosEntrega[0]?.nombre || 'Aprobado';
      const payload: Record<string, unknown> = {};
      docenteIds.forEach((docId) => {
        payload[`entregas.${docId}.entregado`] = entregado;
        payload[`entregas.${docId}.fecha`] = entregado ? today : '';
        payload[`entregas.${docId}.estado`] = entregado ? defaultEstado : '';
      });
      await runTrackedWrite(OperationType.UPDATE, `revisiones/${revisionId}`, () =>
        updateDoc(doc(db, 'revisiones', revisionId), payload)
      );
    },
    [runTrackedWrite]
  );

  // Memorándums y Comunicados Oficiales
  const createComunicado = useCallback(
    async (
      payload: Omit<
        ComunicadoOficial,
        'id' | 'numero' | 'correlativo' | 'anioLectivo' | 'creadoEn' | 'creadoPor'
      > & { numero?: string }
    ): Promise<ComunicadoOficial> => {
      const anioLectivo = (
        stateRef.current.institucion.anioLectivo || '2026 - 2027'
      ).trim();
      const sameTypeYear = stateRef.current.comunicados.filter(
        (c) =>
          c.tipo === payload.tipo && (c.anioLectivo || '').trim() === anioLectivo
      );
      const maxCorrelativo = sameTypeYear.reduce(
        (max, c) => Math.max(max, Number(c.correlativo) || 0),
        sameTypeYear.length
      );
      const correlativo = maxCorrelativo + 1;
      const numFormatted = String(correlativo).padStart(3, '0');
      const prefix =
        payload.tipo === 'memorandum'
          ? 'MEMO'
          : payload.tipo === 'circular'
          ? 'CIRCULAR'
          : 'COMUNICADO';
      const anioSlug = anioLectivo.replace(/\s+/g, '');
      const numero =
        payload.numero?.trim() || `${prefix} N° ${numFormatted}-${anioSlug}-CP`;
      const nowIso = new Date().toISOString();
      const id = `com-${Date.now()}`;
      const creadoPor = usuario?.email || usuario?.nombre || firebaseUser?.uid || '';

      const docItem: ComunicadoOficial = {
        id,
        tipo: payload.tipo,
        numero,
        correlativo,
        anioLectivo,
        fecha: payload.fecha,
        ciudad: payload.ciudad || stateRef.current.institucion.ciudad || 'Quito',
        destinatarioTipo: payload.destinatarioTipo,
        destinatariosIds: payload.destinatariosIds || [],
        areaId: payload.areaId,
        destinatarioResumen: payload.destinatarioResumen.trim(),
        destinatarioCargo: payload.destinatarioCargo?.trim() || '',
        remitenteNombre: payload.remitenteNombre.trim(),
        remitenteCargo: payload.remitenteCargo.trim(),
        conCopia: payload.conCopia?.trim() || '',
        asunto: payload.asunto.trim(),
        cuerpo: payload.cuerpo.trim(),
        despedida: payload.despedida?.trim() || 'Atentamente,',
        incluirVistoBuenoRector: Boolean(payload.incluirVistoBuenoRector),
        estadoDoc: payload.estadoDoc || 'emitido',
        creadoEn: nowIso,
        creadoPor,
      };

      await runTrackedWrite(OperationType.CREATE, `comunicados/${id}`, () =>
        setDoc(doc(db, 'comunicados', id), {
          tipo: docItem.tipo,
          numero: docItem.numero,
          correlativo: docItem.correlativo,
          anioLectivo: docItem.anioLectivo,
          fecha: docItem.fecha,
          ciudad: docItem.ciudad || '',
          destinatarioTipo: docItem.destinatarioTipo,
          destinatariosIds: docItem.destinatariosIds || [],
          areaId: docItem.areaId || null,
          destinatarioResumen: docItem.destinatarioResumen,
          destinatarioCargo: docItem.destinatarioCargo || '',
          remitenteNombre: docItem.remitenteNombre,
          remitenteCargo: docItem.remitenteCargo,
          conCopia: docItem.conCopia || '',
          asunto: docItem.asunto,
          cuerpo: docItem.cuerpo,
          despedida: docItem.despedida || 'Atentamente,',
          incluirVistoBuenoRector: Boolean(docItem.incluirVistoBuenoRector),
          estadoDoc: docItem.estadoDoc,
          creadoEn: docItem.creadoEn,
          creadoPor: docItem.creadoPor,
        })
      );

      return docItem;
    },
    [firebaseUser?.uid, runTrackedWrite, usuario?.email, usuario?.nombre]
  );

  const updateComunicado = useCallback(
    async (id: string, patch: Partial<ComunicadoOficial>) => {
      const updatePayload: Record<string, unknown> = {};
      if (patch.tipo !== undefined) updatePayload.tipo = patch.tipo;
      if (patch.numero !== undefined) updatePayload.numero = patch.numero.trim();
      if (patch.fecha !== undefined) updatePayload.fecha = patch.fecha;
      if (patch.ciudad !== undefined) updatePayload.ciudad = patch.ciudad.trim();
      if (patch.destinatarioTipo !== undefined)
        updatePayload.destinatarioTipo = patch.destinatarioTipo;
      if (patch.destinatariosIds !== undefined)
        updatePayload.destinatariosIds = patch.destinatariosIds;
      if (patch.areaId !== undefined) updatePayload.areaId = patch.areaId || null;
      if (patch.destinatarioResumen !== undefined)
        updatePayload.destinatarioResumen = patch.destinatarioResumen.trim();
      if (patch.destinatarioCargo !== undefined)
        updatePayload.destinatarioCargo = patch.destinatarioCargo.trim();
      if (patch.remitenteNombre !== undefined)
        updatePayload.remitenteNombre = patch.remitenteNombre.trim();
      if (patch.remitenteCargo !== undefined)
        updatePayload.remitenteCargo = patch.remitenteCargo.trim();
      if (patch.conCopia !== undefined) updatePayload.conCopia = patch.conCopia.trim();
      if (patch.asunto !== undefined) updatePayload.asunto = patch.asunto.trim();
      if (patch.cuerpo !== undefined) updatePayload.cuerpo = patch.cuerpo.trim();
      if (patch.despedida !== undefined) updatePayload.despedida = patch.despedida.trim();
      if (patch.incluirVistoBuenoRector !== undefined)
        updatePayload.incluirVistoBuenoRector = patch.incluirVistoBuenoRector;
      if (patch.estadoDoc !== undefined) updatePayload.estadoDoc = patch.estadoDoc;

      await runTrackedWrite(OperationType.UPDATE, `comunicados/${id}`, () =>
        updateDoc(doc(db, 'comunicados', id), updatePayload)
      );
    },
    [runTrackedWrite]
  );

  const deleteComunicado = useCallback(
    async (id: string) => {
      await runTrackedWrite(OperationType.DELETE, `comunicados/${id}`, () =>
        deleteDoc(doc(db, 'comunicados', id))
      );
    },
    [runTrackedWrite]
  );

  // Configuración y Respaldo
  const updateInstitucion = useCallback(
    async (patch: Partial<InstitucionConfig>) => {
      if (patch.modoOscuro !== undefined && Object.keys(patch).length === 1) {
        toggleDarkMode();
        return;
      }
      const nextInst = { ...stateRef.current.institucion, ...patch };
      await runTrackedWrite(OperationType.UPDATE, 'config/institucion', () =>
        saveConfigInstitucion(nextInst, stateRef.current.listas)
      );
    },
    [runTrackedWrite, toggleDarkMode]
  );

  const updateListas = useCallback(
    async (updater: (prev: ListasConfig) => ListasConfig) => {
      const nextListas = updater(stateRef.current.listas);
      await runTrackedWrite(OperationType.UPDATE, 'config/institucion', () =>
        saveConfigInstitucion(stateRef.current.institucion, nextListas)
      );
    },
    [runTrackedWrite]
  );

  const exportBackupJson = useCallback(async () => {
    return exportAllCollectionsFromFirestore(stateRef.current);
  }, []);

  const importBackupJson = useCallback(
    async (raw: string) => {
      const parsed = JSON.parse(raw) as AppState;
      await runTrackedWrite(OperationType.WRITE, 'firestore-backup', () =>
        importBackupJsonToFirestore(parsed)
      );
    },
    [runTrackedWrite]
  );

  const resetDeliveriesOnly = useCallback(async () => {
    const cur = stateRef.current;
    await runTrackedWrite(OperationType.WRITE, 'reiniciar-entregas', () =>
      reiniciarEntregasEnFirestore(
        cur.mesesGestion,
        cur.planificaciones,
        cur.evaluacionesArea,
        cur.revisiones,
        cur.itemsPersonalizados.map((i) => i.id)
      )
    );
  }, [runTrackedWrite]);

  return (
    <AppStoreContext.Provider
      value={{
        state,
        authLoading,
        dataLoading,
        firebaseUser,
        usuario,
        usuariosLista,
        authError,
        syncStatus,
        lastSyncError,
        toasts,
        notify,
        dismissToast,
        clearAuthError,
        isCoordinador,
        isLector,
        canEditArea,
        canEditRevision,
        signIn,
        sendResetPassword,
        signOutUser,
        saveUsuario,
        updateUsuario,
        deleteUsuario,
        loadInitialNomina,
        addDocente,
        updateDocente,
        deleteDocente,
        importDocentes,
        addMesGestion,
        deleteMesGestion,
        setEntregaGestion,
        batchSetGestion,
        addPlanificacion,
        updatePlanificacion,
        deletePlanificacion,
        setEntregaPlanificacion,
        batchSetPlanificacion,
        addAreaConocimiento,
        updateAreaConocimiento,
        deleteAreaConocimiento,
        addEvaluacionArea,
        createEvaluacionesBatch,
        updateEvaluacionArea,
        updateEvaluacionGrupo,
        deleteEvaluacionArea,
        deleteEvaluacionGrupo,
        addExistingGruposToArea,
        setEntregaEvaluacion,
        batchSetEvaluacion,
        addRevision,
        updateRevision,
        deleteRevision,
        setEntregaRevision,
        batchSetRevision,
        addItemPersonalizado,
        deleteItemPersonalizado,
        setEntregaPersonalizada,
        batchSetPersonalizada,
        toggleDarkMode,
        updateInstitucion,
        updateListas,
        createActa,
        deleteActa,
        createComunicado,
        updateComunicado,
        deleteComunicado,
        exportBackupJson,
        importBackupJson,
        resetDeliveriesOnly,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
};

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore debe usarse dentro de AppStoreProvider');
  }
  return ctx;
}
