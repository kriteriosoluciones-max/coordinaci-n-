export const APP_VERSION = '2.1.0';
export const APP_BUILD_DATE = '2026-12-09';
export const APP_BUILD_NUMBER = '20261209';

export interface ReleaseNote {
  version: string;
  fecha: string;
  descripcion: string;
  cambios: string[];
}

export const RELEASE_HISTORY: ReleaseNote[] = [
  {
    version: '2.1.0',
    fecha: '09 de Diciembre, 2026',
    descripcion: 'Actualización mayor con Revisión de Documentos, Comunicados Oficiales y soporte multipantalla para tablets.',
    cambios: [
      'Soporte completo de orientación horizontal (landscape) y vertical (portrait) en tablets y dispositivos móviles.',
      'Módulo de Revisión de Documentos con criterios de verificación, alcance institucional o por área y matriz.',
      'Módulo de Memorándums y Comunicados Oficiales con numeración correlativa automática y plantillas rápidas.',
      'Control de versión y verificación de actualizaciones integrada en Configuración y barra lateral.',
    ],
  },
  {
    version: '2.0.0',
    fecha: '08 de Diciembre, 2026',
    descripcion: 'Migración total a Firestore en tiempo real, actas de entrega-recepción para padres y gestión institucional con doble logo.',
    cambios: [
      'Sincronización en tiempo real vía Firestore y caché persistente offline.',
      'Gestión de identidad institucional con subida y compresión automática de logos (PNG, JPG, SVG).',
      'Generación de actas de entrega-recepción y hojas de firmas en PDF institucional.',
      'Conversión a PWA instalable con notificaciones y soporte offline.',
    ],
  },
];
