import { AppState, ListasConfig } from '../types';
import { NOMINA_INICIAL } from './nomina';

export function createDefaultListas(): ListasConfig {
  return {
    secciones: [
      {
        id: 'sec-gestion',
        nombre: 'Gestión Participativa',
        descripcion: 'Control mensual de entregas de gestión participativa por docente.',
        tipo: 'gestion',
        activa: true,
      },
      {
        id: 'sec-planificaciones',
        nombre: 'Planificaciones',
        descripcion: 'Seguimiento simplificado de PCA, PUD, planificación semanal, Conecta–Nivela–Crea y DIAC.',
        tipo: 'planificaciones',
        activa: true,
      },
      {
        id: 'sec-evaluaciones',
        nombre: 'Evaluaciones por Área',
        descripcion: 'Gestión de áreas de conocimiento, jefe de área, participantes y entregas de evaluaciones.',
        tipo: 'evaluaciones',
        activa: true,
      },
      {
        id: 'sec-revisiones',
        nombre: 'Revisión de Documentos',
        descripcion: 'Documentos de revisión pedagógica (planificaciones, portafolios, evaluaciones, guías) con criterios y observaciones.',
        tipo: 'revisiones',
        activa: true,
      },
    ],
    tiposPlanificacion: [
      'PCA',
      'PUD / Planificación microcurricular',
      'Planificación semanal',
      'Semanas Conecta–Nivela–Crea',
      'Adaptaciones curriculares - DIAC',
    ],
    tiposEvaluacion: [
      'Diagnóstica',
      'Formativa',
      'Sumativa / Parcial',
      'Examen trimestral',
      'Proyecto interdisciplinario',
    ],
    tiposRevision: [
      'Revisión de Planificación',
      'Revisión de Evaluación',
      'Revisión de Portafolio Docente',
      'Revisión de Material / Guía',
      'Verificación de Cumplimiento',
      'Otro',
    ],
    cursosParalelos: [
      '2do EGB A',
      '2do EGB B',
      '3ro EGB A',
      '3ro EGB B',
      '4to EGB A',
      '4to EGB B',
      '5to EGB A',
      '5to EGB B',
      '6to EGB A',
      '7mo EGB A',
      '8vo EGB A',
      '8vo EGB B',
      '9no EGB A',
      '9no EGB B',
      '10mo EGB A',
      '10mo EGB B',
      '1BGU A',
      '1BGU B',
      '2BGU A',
      '2BGU B',
      '3BGU A',
      '3BGU B',
    ],
    jornadas: ['Matutina', 'Vespertina', 'Ambas'],
    estadosEntrega: [
      { id: 'est-aprobado', nombre: 'Aprobado', color: 'emerald' },
      { id: 'est-observaciones', nombre: 'Con observaciones', color: 'blue' },
      { id: 'est-devuelto', nombre: 'Devuelto para corrección', color: 'purple' },
      { id: 'est-atrasado', nombre: 'Atrasado', color: 'amber' },
    ],
  };
}

export function createDefaultInstitucionConfigDoc() {
  const listas = createDefaultListas();
  return {
    nombre: 'Unidad Educativa Fiscal "República de Ecuador"',
    amie: '17H00000',
    logoIzquierdo: '',
    logoDerecho: '',
    coordinador: 'Coordinación Pedagógica Institucional',
    rector: 'MSc. Néstor Danilo Aimacaña Almachi (Rector E)',
    ciudad: 'Quito',
    anioLectivo: '2026 - 2027',
    colorPrimario: '#1e3a8a',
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
  };
}

export function createInitialAppState(darkMode = false): AppState {
  const listas = createDefaultListas();
  const def = createDefaultInstitucionConfigDoc();
  return {
    version: 4,
    institucion: {
      nombre: def.nombre,
      codigoAmie: def.amie,
      logoIzquierdo: def.logoIzquierdo,
      logoDerecho: def.logoDerecho,
      nombreCoordinador: def.coordinador,
      nombreRector: def.rector,
      ciudad: def.ciudad,
      anioLectivo: def.anioLectivo,
      colorPrimario: def.colorPrimario,
      modoOscuro: darkMode,
    },
    listas,
    docentes: [],
    mesesGestion: [],
    planificaciones: [],
    areasConocimiento: [],
    evaluacionesArea: [],
    revisiones: [],
    itemsPersonalizados: [],
    actas: [],
    comunicados: [],
    ultimaActualizacion: new Date().toISOString(),
  };
}

export { NOMINA_INICIAL };
