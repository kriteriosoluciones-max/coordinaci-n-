export type EstadoDocente = 'Activo' | 'Inactivo';

export type ColorEstado = 'emerald' | 'amber' | 'rose' | 'blue' | 'purple' | 'slate';

export type RolUsuario = 'coordinador' | 'jefe_area' | 'lector';

export interface UsuarioPerfil {
  uid: string;
  nombre: string;
  email: string;
  rol: RolUsuario;
  docenteId?: string;
  activo: boolean;
}

export interface EstadoSimpleConfig {
  id: string;
  nombre: string;
  color: ColorEstado;
}

export interface SeccionConfig {
  id: string;
  nombre: string;
  descripcion: string;
  tipo: 'gestion' | 'planificaciones' | 'evaluaciones' | 'revisiones' | 'personalizada';
  activa: boolean;
}

export interface Docente {
  id: string;
  numero: number;
  cedula: string;
  apellidosNombres: string;
  titulo: string;
  jornada: string;
  areas: string[];
  cursos: string;
  correo: string;
  celular: string;
  estado: EstadoDocente;
  esAutoridad?: boolean;
  cargoAutoridad?: string;
}

export interface EntregaMesEntry {
  entregado: boolean;
  observacion: string;
  fecha: string;
}

export interface EntregaEstadoEntry {
  entregado: boolean;
  estado: string;
  observacion: string;
  fecha: string;
  criteriosCumplidos?: Record<string, boolean>;
}

// 1. Gestión Participativa (Mensual) - Firestore: meses/{mesId}
export interface MesGestion {
  id: string;
  mes: number;
  anio: number;
  nombre: string;
  fechaLimite?: string;
  creadoEn: string;
  entregas: Record<string, EntregaMesEntry>;
}

// 2. Planificaciones - Firestore: planificaciones/{id}
export interface PlanificacionItem {
  id: string;
  nombre: string;
  tipo: string;
  fechaLimite?: string;
  creadoEn: string;
  entregas: Record<string, EntregaEstadoEntry>;
}

// 3. Áreas de conocimiento - Firestore: areas/{areaId}
export interface AreaConocimiento {
  id: string;
  nombre: string;
  color: string;
  jefeAreaId: string; // mapped from jefeId in Firestore
  participantesIds: string[]; // mapped from participantes in Firestore
  creadoEn?: string;
}

// 4. Evaluaciones por Área - Firestore: evaluaciones/{id}
export interface EvaluacionAreaItem {
  id: string;
  areaId: string;
  nombre: string;
  tipo: string;
  fechaLimite?: string;
  creadoEn: string;
  grupoId?: string;
  entregas: Record<string, EntregaEstadoEntry>;
}

// 5. Documentos de Revisión - Firestore: revisiones/{id}
export interface RevisionDocItem {
  id: string;
  nombre: string;
  tipo: string;
  alcance: 'todos' | 'area';
  areaId?: string;
  descripcion?: string;
  criterios?: string[];
  fechaLimite?: string;
  creadoEn: string;
  entregas: Record<string, EntregaEstadoEntry>;
}

// 6. Secciones personalizadas - Firestore: secciones_custom/{id}
export interface ItemPersonalizado {
  id: string;
  seccionId: string;
  nombre: string;
  tipo: string;
  fechaLimite?: string;
  creadoEn: string;
  entregas: Record<string, EntregaEstadoEntry>;
}

// 7. Actas de Entrega-Recepción - Firestore: actas/{id}
export type CalidadReceptor =
  | 'Representante legal'
  | 'Presidente/a del Comité de Padres de Familia'
  | 'Delegado/a del Comité de Padres de Familia'
  | 'Otro';

export interface ActaRecibeInfo {
  nombres: string;
  cedula: string;
  calidad: string;
  calidadTipo?: CalidadReceptor;
  calidadOtro?: string;
  cursoParalelo: string;
}

export interface ActaEntregaInfo {
  nombre: string;
  cargo: string;
  cedula?: string;
}

export interface ActaDocumentoItem {
  docenteId: string;
  docenteNombre: string;
  docenteTitulo?: string;
  areaId: string;
  areaNombre: string;
  jefeAreaNombre?: string;
  evaluacionId: string;
  evaluacionNombre: string;
  cursoParalelo: string;
  fechaEntregaDocente: string;
  observacion: string;
}

export interface ActaEntregaRecepcion {
  id: string;
  numero: string;
  correlativo: number;
  anioLectivo: string;
  evaluacionId?: string;
  grupoId?: string;
  evaluacionNombre: string;
  evaluacionTipo?: string;
  areaNombre?: string;
  filtroCurso?: string;
  filtroJornada?: string;
  recibe: ActaRecibeInfo;
  entrega: ActaEntregaInfo;
  fecha: string;
  plazoDevolucion?: string;
  observaciones?: string;
  documentos: ActaDocumentoItem[];
  creadoEn: string;
  creadoPor: string;
}

// 8. Memorándums y Comunicados Oficiales - Firestore: comunicados/{id}
export type TipoComunicadoOficial = 'memorandum' | 'comunicado' | 'circular';

export type DestinatarioComunicadoTipo = 'todos' | 'docentes' | 'area' | 'padres' | 'otro';

export interface ComunicadoOficial {
  id: string;
  tipo: TipoComunicadoOficial;
  numero: string;
  correlativo: number;
  anioLectivo: string;
  fecha: string;
  ciudad?: string;
  destinatarioTipo: DestinatarioComunicadoTipo;
  destinatariosIds?: string[];
  areaId?: string;
  destinatarioResumen: string;
  destinatarioCargo?: string;
  remitenteNombre: string;
  remitenteCargo: string;
  conCopia?: string;
  asunto: string;
  cuerpo: string;
  despedida?: string;
  incluirVistoBuenoRector?: boolean;
  estadoDoc: 'borrador' | 'emitido';
  creadoEn: string;
  creadoPor: string;
}

export interface InstitucionConfig {
  nombre: string;
  codigoAmie: string;
  logoIzquierdo: string;
  logoDerecho: string;
  logoBase64?: string;
  nombreCoordinador: string;
  nombreRector: string;
  ciudad: string;
  anioLectivo: string;
  colorPrimario: string;
  modoOscuro: boolean;
}

export interface ListasConfig {
  secciones: SeccionConfig[];
  tiposPlanificacion: string[];
  tiposEvaluacion: string[];
  tiposRevision: string[];
  cursosParalelos: string[];
  jornadas: string[];
  estadosEntrega: EstadoSimpleConfig[];
}

export interface AppState {
  version: number;
  institucion: InstitucionConfig;
  listas: ListasConfig;
  docentes: Docente[];
  mesesGestion: MesGestion[];
  planificaciones: PlanificacionItem[];
  areasConocimiento: AreaConocimiento[];
  evaluacionesArea: EvaluacionAreaItem[];
  revisiones: RevisionDocItem[];
  itemsPersonalizados: ItemPersonalizado[];
  actas: ActaEntregaRecepcion[];
  comunicados: ComunicadoOficial[];
  ultimaActualizacion: string;
}

export type NavTabId =
  | 'dashboard'
  | 'docentes'
  | 'comunicados'
  | 'reportes'
  | 'usuarios'
  | 'configuracion'
  | `seccion:${string}`;
