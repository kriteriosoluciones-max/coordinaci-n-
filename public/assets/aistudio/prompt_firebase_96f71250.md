# PROMPT PARA AI STUDIO — Conectar la app a Firebase (Auth + Firestore)
(Pegar en el MISMO proyecto. No rehacer la app: conservar diseño y funciones.)

Migra la persistencia de la app de localStorage a **Firebase** (SDK modular v10+, paquete `firebase`) y agrega **autenticación**. Mantén todas las pantallas y funciones actuales.

## 1. Configuración
Crea `src/firebase.ts` con:

```ts
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore, persistentLocalCache } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBrtikUDiV9Xah82D_T78aTuCzAyu3VKrA",
  authDomain: "coordinacion-academica-d5ffe.firebaseapp.com",
  projectId: "coordinacion-academica-d5ffe",
  storageBucket: "coordinacion-academica-d5ffe.firebasestorage.app",
  messagingSenderId: "750771108115",
  appId: "1:750771108115:web:8d8b198ba95dbedbf802e6"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, { localCache: persistentLocalCache() });
```

## 2. Autenticación
- Pantalla de **inicio de sesión** con correo y contraseña (Firebase Auth, Email/Password), con logo y nombre de la institución. Opción "¿Olvidaste tu contraseña?" (sendPasswordResetEmail).
- No hay registro público: los usuarios los crea el coordinador.
- Al iniciar sesión, leer el documento `usuarios/{uid}`. Si no existe o `activo == false`, mostrar "Usuario sin acceso, contacte al coordinador" y cerrar sesión.
- Roles (campo `rol`):
  - `coordinador`: acceso total (crear, editar, borrar, configuración, usuarios).
  - `jefe_area`: ve todo y puede marcar entregas solo en las evaluaciones de las áreas donde es jefe.
  - `lector` (ej. rector): solo ve dashboard e informes, sin editar.
- Ocultar botones de edición según el rol. Mostrar nombre y rol del usuario en la barra superior y botón "Cerrar sesión".
- Módulo **Usuarios** (solo coordinador): lista de documentos `usuarios`, cambiar rol, activar/desactivar, y vincular con un docente de la nómina (`docenteId`, útil para jefes de área). Indicar que la cuenta (correo y contraseña) se crea en la consola de Firebase > Authentication y aquí se pega el UID.

## 3. Modelo de datos en Firestore
- `usuarios/{uid}`: { nombre, email, rol, docenteId?, activo }
- `config/institucion`: { nombre, amie, logoBase64, coordinador, rector, ciudad, anioLectivo, colorPrimario, tiposPlanificacion[], tiposEvaluacion[], estados[{nombre,color}] }
- `docentes/{docenteId}`: { numero, cedula, nombres, titulo, jornada, correo, celular, activo, esAutoridad }
- `meses/{mesId}`: { mes, anio, fechaLimite?, creadoEn, entregas: { [docenteId]: { entregado: bool, observacion, fecha } } }
- `planificaciones/{id}`: { nombre, tipo, fechaLimite?, creadoEn, entregas: { [docenteId]: { entregado, estado, observacion, fecha } } }
- `areas/{areaId}`: { nombre, color, jefeId, participantes: [docenteId] }
- `evaluaciones/{id}`: { areaId, nombre, tipo, fechaLimite?, creadoEn, entregas: { [docenteId]: { entregado, estado, observacion, fecha } } }

Reglas de uso:
- Usar `onSnapshot` para que los cambios se vean en tiempo real en todos los dispositivos.
- Al marcar un check u observación, actualizar solo ese campo con `updateDoc` y ruta con punto (`entregas.${docenteId}.entregado`), con debounce de 600 ms para observaciones.
- Un docente sin registro en `entregas` cuenta como **no entregado** (así todo empieza en 0 %).
- Los porcentajes se calculan en el cliente.
- Mostrar indicador "Guardando… / Guardado" y mensajes de error en español.

## 4. Carga inicial de la nómina
- Si la colección `docentes` está vacía y el usuario es coordinador, mostrar el botón **"Cargar nómina inicial"** que escribe con `writeBatch` los docentes de `data/nomina.ts` (usar la cédula como ID del documento). AIMACAÑA ALMACHI NESTOR DANILO con `esAutoridad: true`.
- Crear `config/institucion` con valores por defecto si no existe.
- Eliminar el uso de localStorage para datos (puede quedar solo para tema claro/oscuro). Mantener exportar/importar respaldo JSON, ahora leyendo y escribiendo en Firestore (solo coordinador).
- El botón "Reiniciar entregas" vacía el mapa `entregas` de meses, planificaciones y evaluaciones (con confirmación).

## 5. Build
- Proyecto Vite + React + TypeScript; `npm run build` debe generar la carpeta `dist`.
- Si hay llamadas a la API de Gemini, no son necesarias: eliminar cualquier dependencia de GEMINI_API_KEY.
