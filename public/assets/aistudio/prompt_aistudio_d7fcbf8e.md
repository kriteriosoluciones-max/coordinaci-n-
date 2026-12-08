# PROMPT PARA GOOGLE AI STUDIO (Build) — App "Control de Entregas Pedagógicas"

Crea una aplicación web en React + TypeScript + Tailwind llamada **"Control de Entregas – Coordinación Pedagógica"** para que un Coordinador Pedagógico de una unidad educativa fiscal de Quito (Ecuador) lleve el control de la entrega de documentos de los docentes. Toda la interfaz en español. Diseño limpio, institucional, responsive (se usará en laptop y en celular). Persistencia de datos en localStorage (con opción de exportar/importar respaldo JSON), sin login obligatorio.

## 1. Nómina de docentes (precargada y editable)
- Módulo "Docentes" con la nómina precargada (ver lista al final). Campos: N°, cédula, apellidos y nombres, título abreviado (MSc., Lic., Ing.), jornada (Matutina / Vespertina / Ambas), áreas/asignaturas que dicta, cursos a cargo (ej. "8vo A, 9no B, 1BGU A"), correo, celular, estado (Activo/Inactivo).
- Agregar, editar, desactivar y eliminar docentes. Importar nómina desde CSV (separador ;) y exportar a CSV.
- Buscador y filtros por jornada, área y estado.

## 2. Tres secciones de entrega (pestañas principales)
### A) Gestión Participativa
- Registro por docente y por período (el coordinador define los períodos: semanas, meses o parciales).
- Cada registro: fecha límite, fecha de entrega, estado (Entregado a tiempo / Entregado atrasado / Pendiente / Con observaciones / Devuelto para corrección), enlace o nombre del archivo, observaciones.

### B) Planificaciones
- Tipos de planificación configurables (por defecto: PCA, PUD / Planificación microcurricular, Planificación semanal, Semanas Conecta–Nivela–Crea, Adaptaciones curriculares - DIAC).
- Registro por docente + tipo + curso/paralelo + período, con los mismos estados, fechas, firma electrónica (Sí/No) y observaciones.

### C) Evaluaciones por Área
- Áreas configurables (por defecto: Lengua y Literatura, Matemática, Ciencias Naturales, Física, Química, Biología, Estudios Sociales, Historia, Educación para la Ciudadanía, Inglés, Educación Física, Educación Cultural y Artística, Emprendimiento y Gestión, Filosofía, Básica Elemental/Media).
- Vista agrupada por área → docentes de esa área → cursos. Tipos de evaluación configurables (Diagnóstica, Formativa, Sumativa/Parcial, Examen trimestral, Proyecto interdisciplinario).
- Mismo esquema de estados, fechas y observaciones; indicador de cumplimiento por área.

## 3. Vista rápida tipo "lista de control"
En cada sección, una tabla matriz: filas = docentes, columnas = períodos/entregas, celdas con chip de color (verde entregado, amarillo atrasado, rojo pendiente, azul con observaciones). Clic en la celda abre un modal para registrar/editar la entrega. Opción de marcar en lote ("marcar seleccionados como entregados hoy").

## 4. Panel principal (Dashboard)
- Tarjetas: % cumplimiento general y por sección, docentes con más pendientes, entregas que vencen esta semana.
- Gráfico de barras de cumplimiento por área y por jornada.
- Lista "Pendientes" con botón para copiar un mensaje recordatorio (formato WhatsApp) por docente.

## 5. Personalización (módulo Configuración)
- Datos de la institución: nombre, código AMIE, logo (subir imagen), nombre del coordinador, nombre del rector, ciudad, año lectivo.
- Editar listas: secciones (renombrar o agregar una cuarta sección), tipos de planificación, áreas, tipos de evaluación, cursos y paralelos, jornadas, estados y sus colores, períodos con fechas límite.
- Tema de color institucional (selector de color primario) y modo claro/oscuro.

## 6. Reportes
- Generar un reporte imprimible / PDF tipo "CONSTANCIA DE ENTREGA DE DOCUMENTOS" con encabezado institucional, fecha ("Quito, [fecha]"), tabla: N°, Docente, Cursos/Área, Documento, Fecha de entrega, Estado, Observaciones, columna Firma en blanco, y al pie firmas del Coordinador Pedagógico y del Rector.
- Filtros del reporte: sección, período, área, jornada, docente.
- Exportar a Excel (xlsx) y CSV.

## 7. Nómina inicial (N° ; Cédula ; Apellidos y nombres)
1;1715607543;ACHIG QUISHPE ELVIRA DEL CARMEN
2;0503795262;AIMACAÑA ALMACHI NESTOR DANILO
3;1718673989;ALBAN TASIGUANO DORIS EUGENIA
4;1713072054;ALMEIDA SERACAPA DORIS BELEN
5;0201905494;AMANGANDI PILAMUNGA CESAR MAURICIO
6;1721770756;AMAYA HERNANDEZ DANILO STALIN
7;1716052384;AMOR ACEDO FRANCISCO JOSE
8;1718407024;BONIFAZ PARRA GERMAN NEPTALI
9;1716208556;CACERES QUINATOA MARIA ELENA
10;0502407844;CAMALLE HERRERA LAURA MERCEDES
11;1718112699;CARCELEN ORDOÑEZ JULIA TATIANA
12;1713865994;CARPIO ORDOÑEZ INGRID DAYANARA
13;0503010175;CHICAIZA YANEZ FLOR IRENE
14;1725534794;CORRALES TARIRA WELLINGTON FERNANDO
15;1720827755;GARCIA ROSADO VIVIANA KATHERINE
16;1804792743;GAVILANES PILAMUNGA DARIO JAVIER
17;1721826962;GORDON RAMIREZ ANDREA MARGARITA
18;1712197340;GUAMANI TIPANQUIZA JEANETTE DEL PILAR
19;1711839108;JARRIN MEDINA CARMEN ESTHER
20;1710949080;LLANOS VELOZ SONIA MARIA
21;1718534363;LLUMIQUINGA ASIMBAYA KATHERINE ELIZABETH
22;1711871200;MAZA AGURTO OSMAN IVAN
23;1709768731;MEDINA NAMCELA JUAN CARLOS
24;1716746381;MINA MALDONADO VERONICA YADIRA
25;0202102075;MONAR MORA LEANDRO DELFIN
26;1713362372;MONGE VACA JORGE GERARDO
27;1711320877;MORENO ZULCA RITA CECIVEL
28;1719208595;MOSCUY SALAZAR FRANCISCO RODRIGO
29;1752100485;MUÑOZ MURILLO EDITH CRISTINA
30;1710293513;NIETO PILLAJO GLADYS ESPERANZA
31;1713493557;PEDRAZA GUAMAN GONZALO JAVIER
32;1710606599;PILAMUNGA YUGCHA MARIA ESTHER
33;1708385503;PORRAS MERINO YOLANDA PATRICIO
34;0501633937;QUISPE COQUE GLADIS ALICIA
35;1705966099;RUALES REYES DANILO PETRONIO
36;1714114343;SALAZAR PACAS EMMA JEANNETH
37;1723136469;SALAZAR ROSERO BYRON ALEJANDRO
38;1717627770;SUQUILLO MENDOZA MARIA FERNANDA
39;1725440778;TACURI PILATAXI JEANETH VERONICA
40;1716227994;TOAPANTA QUIÑA NORMA MARIBEL
41;0201737301;VILLACRES ESPIN GLADYS MARIANA
42;1724360993;YANEZ QUINTEROS GEOVANNA ELIZABETH

Asigna inicialmente estos datos conocidos (el resto queda editable y en blanco):
- CARCELEN ORDOÑEZ JULIA TATIANA (MSc.): 8vo, 9no A-B, 10mo A – Matutina
- QUISPE COQUE GLADIS ALICIA (MSc.): 8vo A, 9no A, 10mo A, 1BGU B – Vespertina
- ACHIG QUISHPE ELVIRA DEL CARMEN (Lcda.): Matemática 10mo B, 1BGU A, 2BGU A, 3BGU A – Vespertina
- TOAPANTA QUIÑA NORMA MARIBEL (MSc.): 10mo B Matutina; 8vo, 9no, 10mo Vespertina
- GAVILANES PILAMUNGA DARIO JAVIER (MSc.): 1BGU A-B, 2BGU, 3BGU – Vespertina
- AMAYA HERNANDEZ DANILO STALIN (Ing.): Física 1BGU A-B, 2BGU, 3BGU – Vespertina
- CAMALLE HERRERA LAURA MERCEDES (MSc.): 8vo, 9no A-B, 10mo A-B Matutina; 8vo A Vespertina
- PEDRAZA GUAMAN GONZALO JAVIER (MSc.): CCNN 9no A, 10mo A; Química 1BGU A-B, 2BGU – Vespertina
- TACURI PILATAXI JEANETH VERONICA (MSc.): Biología 1BGU A-B, 2BGU, 3BGU – Vespertina
- SALAZAR PACAS EMMA JEANNETH (Lic.): 8vo, 9no A-B, 10mo A-B Matutina; 8vo A Vespertina
- MONGE VACA JORGE GERARDO (MSc.): EESS 9no A, 10mo A; Historia 1BGU A-B, 2BGU, 3BGU; EPC 1BGU A-B, 2BGU – Vespertina
- AMANGANDI PILAMUNGA CESAR MAURICIO (Lic.): 8vo, 9no A-B, 10mo A-B Matutina; 8vo A, 9no, 10mo, 1BGU, 2BGU Vespertina
- ALBAN TASIGUANO DORIS EUGENIA (MSc.): 3ro B, 4to A-B, 5to A-B, 6to A, 7mo A, 8vo A, 9no A-B, 10mo A-B – Matutina
- MONAR MORA LEANDRO DELFIN (MSc.): 3ro A a 10mo A, 1BGU A-B, 2BGU A, 3BGU A – Vespertina
- MAZA AGURTO OSMAN IVAN (Lic.): 2do A-B, 3ro A Matutina; 2do A Vespertina
- AIMACAÑA ALMACHI NESTOR DANILO: Rector (E) – marcar como autoridad, no como docente que entrega.

## 8. Requisitos técnicos
- Componentes reutilizables, código ordenado por carpetas (components, pages, data, hooks, utils).
- Datos semilla en un archivo `data/nomina.ts` para poder reemplazarlos fácilmente.
- Confirmación antes de eliminar; botón "Restablecer datos de ejemplo".
- Preparar una capa de datos fácil de migrar después a Firebase/Firestore para que varios usuarios accedan.
