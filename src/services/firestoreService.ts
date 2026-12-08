import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { NOMINA_INICIAL } from '../data/nomina';
import {
  createDefaultInstitucionConfigDoc,
  createDefaultListas,
} from '../data/seedConfig';
import { db } from '../firebase';
import {
  ActaEntregaRecepcion,
  AppState,
  AreaConocimiento,
  ComunicadoOficial,
  Docente,
  EstadoSimpleConfig,
  EvaluacionAreaItem,
  InstitucionConfig,
  ItemPersonalizado,
  ListasConfig,
  MesGestion,
  PlanificacionItem,
  RevisionDocItem,
  RolUsuario,
  UsuarioPerfil,
} from '../types';

export interface FullBackupPayload extends AppState {
  usuarios?: UsuarioPerfil[];
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'config', 'institucion'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase offline: verifique la configuración o conexión a internet.');
    }
  }
}

export async function ensureConfigInstitucionExists(): Promise<void> {
  const ref = doc(db, 'config', 'institucion');
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, createDefaultInstitucionConfigDoc());
  }
}

export async function saveConfigInstitucion(
  institucion: InstitucionConfig,
  listas: ListasConfig
): Promise<void> {
  const ref = doc(db, 'config', 'institucion');
  await setDoc(
    ref,
    {
      nombre: institucion.nombre,
      amie: institucion.codigoAmie,
      logoIzquierdo: institucion.logoIzquierdo ?? institucion.logoBase64 ?? '',
      logoDerecho: institucion.logoDerecho || '',
      coordinador: institucion.nombreCoordinador,
      rector: institucion.nombreRector,
      ciudad: institucion.ciudad || 'Quito',
      anioLectivo: institucion.anioLectivo,
      colorPrimario: institucion.colorPrimario,
      tiposPlanificacion: listas.tiposPlanificacion,
      tiposEvaluacion: listas.tiposEvaluacion,
      tiposRevision: listas.tiposRevision,
      estados: listas.estadosEntrega.map((e) => ({
        id: e.id,
        nombre: e.nombre,
        color: e.color,
      })),
      secciones: listas.secciones,
      cursosParalelos: listas.cursosParalelos,
      jornadas: listas.jornadas,
    },
    { merge: true }
  );
}

export async function loadInitialNominaToFirestore(): Promise<number> {
  const batch = writeBatch(db);
  NOMINA_INICIAL.forEach((d) => {
    const docRef = doc(db, 'docentes', d.cedula);
    batch.set(docRef, {
      numero: d.numero,
      cedula: d.cedula,
      nombres: d.apellidosNombres,
      titulo: d.titulo || '',
      jornada: d.jornada || '',
      correo: d.correo || '',
      celular: d.celular || '',
      activo: d.estado === 'Activo',
      esAutoridad: Boolean(d.esAutoridad),
      cargoAutoridad: d.cargoAutoridad || '',
      areas: d.areas || [],
      cursos: d.cursos || '',
    });
  });
  await batch.commit();
  return NOMINA_INICIAL.length;
}

export function mapDocenteToFirestore(d: Omit<Docente, 'id'>) {
  return {
    numero: d.numero,
    cedula: d.cedula,
    nombres: d.apellidosNombres,
    titulo: d.titulo || '',
    jornada: d.jornada || '',
    correo: d.correo || '',
    celular: d.celular || '',
    activo: d.estado === 'Activo',
    esAutoridad: Boolean(d.esAutoridad),
    cargoAutoridad: d.cargoAutoridad || '',
    areas: d.areas || [],
    cursos: d.cursos || '',
  };
}

export function mapFirestoreToDocente(id: string, data: Record<string, unknown>): Docente {
  const activo = data.activo !== undefined ? Boolean(data.activo) : true;
  return {
    id,
    numero: Number(data.numero) || 0,
    cedula: String(data.cedula || id),
    apellidosNombres: String(data.nombres || data.apellidosNombres || ''),
    titulo: String(data.titulo || ''),
    jornada: String(data.jornada || ''),
    areas: Array.isArray(data.areas) ? (data.areas as string[]) : [],
    cursos: String(data.cursos || ''),
    correo: String(data.correo || ''),
    celular: String(data.celular || ''),
    estado: activo ? 'Activo' : 'Inactivo',
    esAutoridad: Boolean(data.esAutoridad),
    cargoAutoridad: String(data.cargoAutoridad || ''),
  };
}

export async function reiniciarEntregasEnFirestore(
  meses: MesGestion[],
  planificaciones: PlanificacionItem[],
  evaluaciones: EvaluacionAreaItem[],
  revisiones: RevisionDocItem[],
  customIds: string[]
): Promise<void> {
  const allRefs = [
    ...meses.map((m) => doc(db, 'meses', m.id)),
    ...planificaciones.map((p) => doc(db, 'planificaciones', p.id)),
    ...evaluaciones.map((ev) => doc(db, 'evaluaciones', ev.id)),
    ...revisiones.map((r) => doc(db, 'revisiones', r.id)),
    ...customIds.map((id) => doc(db, 'secciones_custom', id)),
  ];

  // Firestore writeBatch limit is 500 ops per batch
  const CHUNK = 450;
  for (let i = 0; i < allRefs.length; i += CHUNK) {
    const batch = writeBatch(db);
    allRefs.slice(i, i + CHUNK).forEach((ref) => {
      batch.update(ref, { entregas: {} });
    });
    await batch.commit();
  }
}

export async function exportAllCollectionsFromFirestore(
  fallbackState: AppState
): Promise<string> {
  const [
    configSnap,
    docentesSnap,
    mesesSnap,
    planSnap,
    areasSnap,
    evalSnap,
    revSnap,
    customSnap,
    actasSnap,
    comSnap,
    usuariosSnap,
  ] = await Promise.all([
    getDoc(doc(db, 'config', 'institucion')),
    getDocs(collection(db, 'docentes')),
    getDocs(collection(db, 'meses')),
    getDocs(collection(db, 'planificaciones')),
    getDocs(collection(db, 'areas')),
    getDocs(collection(db, 'evaluaciones')),
    getDocs(collection(db, 'revisiones')),
    getDocs(collection(db, 'secciones_custom')),
    getDocs(collection(db, 'actas')),
    getDocs(collection(db, 'comunicados')),
    getDocs(collection(db, 'usuarios')),
  ]);

  const defListas = createDefaultListas();
  const defDoc = createDefaultInstitucionConfigDoc();

  let institucion = fallbackState.institucion;
  let listas = fallbackState.listas;

  if (configSnap.exists()) {
    const d = configSnap.data();
    const estadosRaw = Array.isArray(d.estados) ? d.estados : defDoc.estados;
    const estadosParsed: EstadoSimpleConfig[] = estadosRaw.map(
      (e: { id?: string; nombre: string; color?: string }, idx: number) => ({
        id: e.id || `est-${idx}`,
        nombre: e.nombre,
        color: (e.color as EstadoSimpleConfig['color']) || 'slate',
      })
    );
    institucion = {
      nombre: String(d.nombre || defDoc.nombre),
      codigoAmie: String(d.amie || defDoc.amie),
      logoIzquierdo: String(d.logoIzquierdo ?? d.logoBase64 ?? ''),
      logoDerecho: String(d.logoDerecho || ''),
      nombreCoordinador: String(d.coordinador || defDoc.coordinador),
      nombreRector: String(d.rector || defDoc.rector),
      ciudad: String(d.ciudad || defDoc.ciudad),
      anioLectivo: String(d.anioLectivo || defDoc.anioLectivo),
      colorPrimario: String(d.colorPrimario || defDoc.colorPrimario),
      modoOscuro: fallbackState.institucion.modoOscuro,
    };
    listas = {
      secciones: Array.isArray(d.secciones) ? d.secciones : defListas.secciones,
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
    };
  }

  const docentes = docentesSnap.docs
    .map((s) => mapFirestoreToDocente(s.id, s.data()))
    .sort((a, b) => a.numero - b.numero);

  const mesesGestion: MesGestion[] = mesesSnap.docs
    .map((s) => {
      const d = s.data();
      return {
        id: s.id,
        mes: Number(d.mes) || 1,
        anio: Number(d.anio) || new Date().getFullYear(),
        nombre: String(d.nombre || ''),
        fechaLimite: d.fechaLimite ? String(d.fechaLimite) : undefined,
        creadoEn: String(d.creadoEn || ''),
        entregas: (d.entregas as MesGestion['entregas']) || {},
      };
    })
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));

  const planificaciones: PlanificacionItem[] = planSnap.docs
    .map((s) => {
      const d = s.data();
      return {
        id: s.id,
        nombre: String(d.nombre || ''),
        tipo: String(d.tipo || ''),
        fechaLimite: d.fechaLimite ? String(d.fechaLimite) : undefined,
        creadoEn: String(d.creadoEn || ''),
        entregas: (d.entregas as PlanificacionItem['entregas']) || {},
      };
    })
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));

  const areasConocimiento: AreaConocimiento[] = areasSnap.docs
    .map((s) => {
      const d = s.data();
      return {
        id: s.id,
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

  const evaluacionesArea: EvaluacionAreaItem[] = evalSnap.docs
    .map((s) => {
      const d = s.data();
      return {
        id: s.id,
        areaId: String(d.areaId || ''),
        nombre: String(d.nombre || ''),
        tipo: String(d.tipo || ''),
        fechaLimite: d.fechaLimite ? String(d.fechaLimite) : undefined,
        creadoEn: String(d.creadoEn || ''),
        grupoId: d.grupoId ? String(d.grupoId) : undefined,
        entregas: (d.entregas as EvaluacionAreaItem['entregas']) || {},
      };
    })
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));

  const itemsPersonalizados: ItemPersonalizado[] = customSnap.docs
    .map((s) => {
      const d = s.data();
      return {
        id: s.id,
        seccionId: String(d.seccionId || ''),
        nombre: String(d.nombre || ''),
        tipo: String(d.tipo || ''),
        fechaLimite: d.fechaLimite ? String(d.fechaLimite) : undefined,
        creadoEn: String(d.creadoEn || ''),
        entregas: (d.entregas as ItemPersonalizado['entregas']) || {},
      };
    })
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));

  const usuarios: UsuarioPerfil[] = usuariosSnap.docs.map((s) => {
    const d = s.data();
    return {
      uid: s.id,
      nombre: String(d.nombre || ''),
      email: String(d.email || ''),
      rol: (d.rol as RolUsuario) || 'lector',
      docenteId: d.docenteId ? String(d.docenteId) : undefined,
      activo: Boolean(d.activo),
    };
  });

  const actas: ActaEntregaRecepcion[] = actasSnap.docs
    .map((s) => {
      const d = s.data();
      return {
        id: s.id,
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

  const revisiones: RevisionDocItem[] = revSnap.docs
    .map((s) => {
      const d = s.data();
      return {
        id: s.id,
        nombre: String(d.nombre || ''),
        tipo: String(d.tipo || ''),
        alcance: (d.alcance === 'area' ? 'area' : 'todos') as 'todos' | 'area',
        areaId: d.areaId ? String(d.areaId) : undefined,
        descripcion: d.descripcion ? String(d.descripcion) : undefined,
        criterios: Array.isArray(d.criterios) ? (d.criterios as string[]) : undefined,
        fechaLimite: d.fechaLimite ? String(d.fechaLimite) : undefined,
        creadoEn: String(d.creadoEn || ''),
        entregas: (d.entregas as RevisionDocItem['entregas']) || {},
      };
    })
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));

  const comunicados: ComunicadoOficial[] = comSnap.docs
    .map((s) => {
      const d = s.data();
      return {
        id: s.id,
        tipo: (d.tipo as ComunicadoOficial['tipo']) || 'memorandum',
        numero: String(d.numero || ''),
        correlativo: Number(d.correlativo) || 1,
        anioLectivo: String(d.anioLectivo || ''),
        fecha: String(d.fecha || ''),
        ciudad: d.ciudad ? String(d.ciudad) : undefined,
        destinatarioTipo: (d.destinatarioTipo as ComunicadoOficial['destinatarioTipo']) || 'todos',
        destinatariosIds: Array.isArray(d.destinatariosIds)
          ? (d.destinatariosIds as string[])
          : undefined,
        areaId: d.areaId ? String(d.areaId) : undefined,
        destinatarioResumen: String(d.destinatarioResumen || ''),
        destinatarioCargo: d.destinatarioCargo ? String(d.destinatarioCargo) : undefined,
        remitenteNombre: String(d.remitenteNombre || ''),
        remitenteCargo: String(d.remitenteCargo || ''),
        conCopia: d.conCopia ? String(d.conCopia) : undefined,
        asunto: String(d.asunto || ''),
        cuerpo: String(d.cuerpo || ''),
        despedida: d.despedida ? String(d.despedida) : undefined,
        incluirVistoBuenoRector: Boolean(d.incluirVistoBuenoRector),
        estadoDoc: (d.estadoDoc === 'borrador' ? 'borrador' : 'emitido') as 'borrador' | 'emitido',
        creadoEn: String(d.creadoEn || ''),
        creadoPor: String(d.creadoPor || ''),
      };
    })
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));

  const payload: FullBackupPayload = {
    version: 4,
    institucion,
    listas,
    docentes,
    mesesGestion,
    planificaciones,
    areasConocimiento,
    evaluacionesArea,
    revisiones,
    itemsPersonalizados,
    actas,
    comunicados,
    usuarios,
    ultimaActualizacion: new Date().toISOString(),
  };

  return JSON.stringify(payload, null, 2);
}

export async function importBackupJsonToFirestore(
  backup: FullBackupPayload
): Promise<void> {
  if (
    !backup ||
    typeof backup !== 'object' ||
    !backup.institucion ||
    !backup.listas ||
    !Array.isArray(backup.docentes)
  ) {
    throw new Error('El archivo JSON no corresponde a un respaldo válido.');
  }

  await saveConfigInstitucion(backup.institucion, backup.listas);

  const itemsToWrite: Array<{ col: string; id: string; data: Record<string, unknown> }> = [];

  backup.docentes.forEach((d) => {
    itemsToWrite.push({
      col: 'docentes',
      id: d.id || d.cedula,
      data: mapDocenteToFirestore(d),
    });
  });

  (backup.mesesGestion || []).forEach((m) => {
    itemsToWrite.push({
      col: 'meses',
      id: m.id,
      data: {
        mes: m.mes,
        anio: m.anio,
        nombre: m.nombre,
        fechaLimite: m.fechaLimite || null,
        creadoEn: m.creadoEn,
        entregas: m.entregas || {},
      },
    });
  });

  (backup.planificaciones || []).forEach((p) => {
    itemsToWrite.push({
      col: 'planificaciones',
      id: p.id,
      data: {
        nombre: p.nombre,
        tipo: p.tipo,
        fechaLimite: p.fechaLimite || null,
        creadoEn: p.creadoEn,
        entregas: p.entregas || {},
      },
    });
  });

  (backup.areasConocimiento || []).forEach((a: AreaConocimiento) => {
    itemsToWrite.push({
      col: 'areas',
      id: a.id,
      data: {
        nombre: a.nombre,
        color: a.color,
        jefeId: a.jefeAreaId || '',
        participantes: a.participantesIds || [],
        creadoEn: a.creadoEn || new Date().toISOString(),
      },
    });
  });

  (backup.evaluacionesArea || []).forEach((ev) => {
    itemsToWrite.push({
      col: 'evaluaciones',
      id: ev.id,
      data: {
        areaId: ev.areaId,
        nombre: ev.nombre,
        tipo: ev.tipo,
        fechaLimite: ev.fechaLimite || null,
        creadoEn: ev.creadoEn,
        grupoId: ev.grupoId || null,
        entregas: ev.entregas || {},
      },
    });
  });

  (backup.itemsPersonalizados || []).forEach((it) => {
    itemsToWrite.push({
      col: 'secciones_custom',
      id: it.id,
      data: {
        seccionId: it.seccionId,
        nombre: it.nombre,
        tipo: it.tipo,
        fechaLimite: it.fechaLimite || null,
        creadoEn: it.creadoEn,
        entregas: it.entregas || {},
      },
    });
  });

  (backup.actas || []).forEach((a) => {
    if (!a.id) return;
    itemsToWrite.push({
      col: 'actas',
      id: a.id,
      data: {
        numero: a.numero,
        correlativo: a.correlativo || 1,
        anioLectivo: a.anioLectivo || '',
        evaluacionId: a.evaluacionId || null,
        grupoId: a.grupoId || null,
        evaluacionNombre: a.evaluacionNombre || '',
        evaluacionTipo: a.evaluacionTipo || null,
        areaNombre: a.areaNombre || null,
        filtroCurso: a.filtroCurso || null,
        filtroJornada: a.filtroJornada || null,
        recibe: a.recibe,
        entrega: a.entrega,
        fecha: a.fecha,
        plazoDevolucion: a.plazoDevolucion || null,
        observaciones: a.observaciones || '',
        documentos: a.documentos || [],
        creadoEn: a.creadoEn,
        creadoPor: a.creadoPor || '',
      },
    });
  });

  (backup.revisiones || []).forEach((rev) => {
    itemsToWrite.push({
      col: 'revisiones',
      id: rev.id,
      data: {
        nombre: rev.nombre,
        tipo: rev.tipo,
        alcance: rev.alcance || 'todos',
        areaId: rev.areaId || null,
        descripcion: rev.descripcion || '',
        criterios: rev.criterios || [],
        fechaLimite: rev.fechaLimite || null,
        creadoEn: rev.creadoEn,
        entregas: rev.entregas || {},
      },
    });
  });

  (backup.comunicados || []).forEach((com) => {
    if (!com.id) return;
    itemsToWrite.push({
      col: 'comunicados',
      id: com.id,
      data: {
        tipo: com.tipo,
        numero: com.numero,
        correlativo: com.correlativo || 1,
        anioLectivo: com.anioLectivo || '',
        fecha: com.fecha,
        ciudad: com.ciudad || '',
        destinatarioTipo: com.destinatarioTipo || 'todos',
        destinatariosIds: com.destinatariosIds || [],
        areaId: com.areaId || null,
        destinatarioResumen: com.destinatarioResumen,
        destinatarioCargo: com.destinatarioCargo || '',
        remitenteNombre: com.remitenteNombre,
        remitenteCargo: com.remitenteCargo,
        conCopia: com.conCopia || '',
        asunto: com.asunto,
        cuerpo: com.cuerpo,
        despedida: com.despedida || 'Atentamente,',
        incluirVistoBuenoRector: Boolean(com.incluirVistoBuenoRector),
        estadoDoc: com.estadoDoc || 'emitido',
        creadoEn: com.creadoEn,
        creadoPor: com.creadoPor || '',
      },
    });
  });

  (backup.usuarios || []).forEach((u) => {
    if (!u.uid) return;
    itemsToWrite.push({
      col: 'usuarios',
      id: u.uid,
      data: {
        nombre: u.nombre || '',
        email: u.email || '',
        rol: u.rol || 'lector',
        docenteId: u.docenteId || null,
        activo: Boolean(u.activo),
      },
    });
  });

  const CHUNK = 400;
  for (let i = 0; i < itemsToWrite.length; i += CHUNK) {
    const batch = writeBatch(db);
    itemsToWrite.slice(i, i + CHUNK).forEach((entry) => {
      batch.set(doc(db, entry.col, entry.id), entry.data, { merge: true });
    });
    await batch.commit();
  }
}
