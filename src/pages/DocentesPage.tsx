import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  UserPlus,
  Upload,
  Download,
  Pencil,
  Trash2,
  UserCheck,
  UserX,
  X,
  ShieldCheck,
  DatabaseZap,
  Plus,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAppStore } from '../hooks/useAppStore';
import { Docente, EstadoDocente } from '../types';
import { exportCsvFile, parseDocentesCsv } from '../utils/exportUtils';

export const DocentesPage: React.FC = () => {
  const {
    state,
    dataLoading,
    isCoordinador,
    loadInitialNomina,
    addDocente,
    updateDocente,
    deleteDocente,
    importDocentes,
    notify,
  } = useAppStore();
  const { docentes, areasConocimiento, listas } = state;

  const [search, setSearch] = useState('');
  const [jornadaFiltro, setJornadaFiltro] = useState('Todas');
  const [areaFiltro, setAreaFiltro] = useState('Todas');
  const [estadoFiltro, setEstadoFiltro] = useState<'Todos' | EstadoDocente>('Todos');
  const [loadingNomina, setLoadingNomina] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<Docente | null>(null);
  const [docToDelete, setDocToDelete] = useState<Docente | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [numero, setNumero] = useState(1);
  const [cedula, setCedula] = useState('');
  const [apellidosNombres, setApellidosNombres] = useState('');
  const [titulo, setTitulo] = useState('');
  const [jornada, setJornada] = useState('');
  const [areasText, setAreasText] = useState('');
  const [cursos, setCursos] = useState('');
  const [correo, setCorreo] = useState('');
  const [celular, setCelular] = useState('');
  const [estado, setEstado] = useState<EstadoDocente>('Activo');
  const [esAutoridad, setEsAutoridad] = useState(false);
  const [cargoAutoridad, setCargoAutoridad] = useState('');

  // Collect distinct areas from teacher records and created knowledge areas
  const availableAreaNames = useMemo(() => {
    const set = new Set<string>();
    areasConocimiento.forEach((a) => set.add(a.nombre));
    docentes.forEach((d) => d.areas.forEach((ar) => set.add(ar)));
    return Array.from(set).sort();
  }, [areasConocimiento, docentes]);

  const filteredDocentes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docentes.filter((d) => {
      if (q) {
        const matches =
          d.apellidosNombres.toLowerCase().includes(q) ||
          d.cedula.toLowerCase().includes(q) ||
          d.cursos.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (jornadaFiltro !== 'Todas') {
        if (jornadaFiltro === 'Sin asignar') {
          if (d.jornada) return false;
        } else if (d.jornada !== jornadaFiltro) {
          return false;
        }
      }
      if (areaFiltro !== 'Todas') {
        const inCreatedArea = areasConocimiento.some(
          (a) => a.nombre === areaFiltro && a.participantesIds.includes(d.id)
        );
        if (!d.areas.includes(areaFiltro) && !inCreatedArea) return false;
      }
      if (estadoFiltro !== 'Todos' && d.estado !== estadoFiltro) {
        return false;
      }
      return true;
    });
  }, [docentes, search, jornadaFiltro, areaFiltro, estadoFiltro, areasConocimiento]);

  const openCreateModal = () => {
    const nextNum =
      docentes.length > 0 ? Math.max(...docentes.map((d) => d.numero)) + 1 : 1;
    setEditingDoc(null);
    setNumero(nextNum);
    setCedula('');
    setApellidosNombres('');
    setTitulo('');
    setJornada('');
    setAreasText('');
    setCursos('');
    setCorreo('');
    setCelular('');
    setEstado('Activo');
    setEsAutoridad(false);
    setCargoAutoridad('');
    setModalOpen(true);
  };

  const openEditModal = (doc: Docente) => {
    setEditingDoc(doc);
    setNumero(doc.numero);
    setCedula(doc.cedula);
    setApellidosNombres(doc.apellidosNombres);
    setTitulo(doc.titulo);
    setJornada(doc.jornada);
    setAreasText(doc.areas.join(', '));
    setCursos(doc.cursos);
    setCorreo(doc.correo);
    setCelular(doc.celular);
    setEstado(doc.estado);
    setEsAutoridad(Boolean(doc.esAutoridad));
    setCargoAutoridad(doc.cargoAutoridad || '');
    setModalOpen(true);
  };

  const handleSaveDocente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apellidosNombres.trim() || !cedula.trim()) return;

    const areasParsed = areasText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Omit<Docente, 'id'> = {
      numero: Number(numero) || 1,
      cedula: cedula.trim(),
      apellidosNombres: apellidosNombres.trim().toUpperCase(),
      titulo: titulo.trim(),
      jornada: jornada.trim(),
      areas: areasParsed,
      cursos: cursos.trim(),
      correo: correo.trim(),
      celular: celular.trim(),
      estado,
      esAutoridad,
      cargoAutoridad: esAutoridad ? cargoAutoridad.trim() || 'Autoridad' : '',
    };

    if (editingDoc) {
      await updateDocente(editingDoc.id, payload);
      notify('Datos del docente actualizados');
    } else {
      await addDocente(payload);
      notify('Docente agregado a la nómina');
    }
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const headers = [
      'N',
      'CEDULA',
      'DOCENTE',
      'TITULO',
      'JORNADA',
      'AREAS',
      'CURSOS',
      'CORREO',
      'CELULAR',
      'ESTADO',
    ];
    const rows = filteredDocentes.map((d) => [
      d.numero,
      d.cedula,
      d.apellidosNombres,
      d.titulo,
      d.jornada,
      d.areas.join(', '),
      d.cursos,
      d.correo,
      d.celular,
      d.estado,
    ]);
    exportCsvFile('nomina_docentes.csv', headers, rows);
    notify('Nómina exportada en formato CSV (separador ;)');
  };

  const handleImportCsvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result || '');
      const parsed = parseDocentesCsv(text, docentes.length);
      if (parsed.length === 0) {
        notify('No se encontraron registros válidos en el archivo CSV.', 'error');
      } else {
        await importDocentes(parsed);
        notify(`Se importaron/actualizaron ${parsed.length} docente(s) en Firestore`);
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleCargarNominaInicial = async () => {
    setLoadingNomina(true);
    try {
      await loadInitialNomina();
      notify('Nómina inicial de 42 docentes cargada en Firestore');
    } finally {
      setLoadingNomina(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por apellidos, nombres, cédula o curso..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {isCoordinador && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleImportCsvChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importar CSV
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] md:min-h-0 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>

            {isCoordinador && (
              <button
                type="button"
                onClick={openCreateModal}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap shrink-0 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Agregar docente
              </button>
            )}
          </div>
        </div>

        {/* Filtros móviles con chips deslizables */}
        <div className="md:hidden space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {['Todas', ...listas.jornadas, 'Sin asignar'].map((j) => {
              const active = jornadaFiltro === j;
              return (
                <button
                  key={j}
                  type="button"
                  onClick={() => setJornadaFiltro(j)}
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-white border-transparent bg-[var(--brand-primary)]'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {j === 'Todas' ? 'Todas las jornadas' : j}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={areaFiltro}
              onChange={(e) => setAreaFiltro(e.target.value)}
              className="w-full px-2.5 py-2 text-base rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
            >
              <option value="Todas">Todas las áreas</option>
              {availableAreaNames.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <select
              value={estadoFiltro}
              onChange={(e) => setEstadoFiltro(e.target.value as 'Todos' | EstadoDocente)}
              className="w-full px-2.5 py-2 text-base rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
            >
              <option value="Todos">Todos los estados</option>
              <option value="Activo">Activo</option>
              <option value="Inactivo">Inactivo</option>
            </select>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Mostrando {filteredDocentes.length} de {docentes.length} registros
          </div>
        </div>

        <div className="hidden md:flex flex-wrap items-center gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500 dark:text-slate-400">Jornada:</label>
            <select
              value={jornadaFiltro}
              onChange={(e) => setJornadaFiltro(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
            >
              <option value="Todas">Todas</option>
              {listas.jornadas.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
              <option value="Sin asignar">Sin asignar</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500 dark:text-slate-400">Área:</label>
            <select
              value={areaFiltro}
              onChange={(e) => setAreaFiltro(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
            >
              <option value="Todas">Todas las áreas</option>
              {availableAreaNames.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500 dark:text-slate-400">Estado:</label>
            <select
              value={estadoFiltro}
              onChange={(e) => setEstadoFiltro(e.target.value as 'Todos' | EstadoDocente)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
            >
              <option value="Todos">Todos</option>
              <option value="Activo">Activo</option>
              <option value="Inactivo">Inactivo</option>
            </select>
          </div>

          <span className="ml-auto text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Mostrando {filteredDocentes.length} de {docentes.length} registros
          </span>
        </div>
      </div>

      {!dataLoading && docentes.length === 0 ? (
        <div className="p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No hay docentes registrados en Firestore
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {isCoordinador
              ? 'Cargue la nómina institucional inicial de 42 docentes con un clic, importe un archivo CSV o agregue docentes manualmente.'
              : 'El coordinador aún no ha cargado la nómina de docentes.'}
          </p>
          {isCoordinador && (
            <button
              type="button"
              disabled={loadingNomina}
              onClick={handleCargarNominaInicial}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
            >
              <DatabaseZap className="w-4 h-4" />
              {loadingNomina ? 'Cargando nómina…' : 'Cargar nómina inicial'}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Vista móvil en tarjetas */}
          <div className="md:hidden space-y-2.5">
            {filteredDocentes.length === 0 ? (
              <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
                No se encontraron docentes con los criterios seleccionados.
              </div>
            ) : (
              filteredDocentes.map((doc) => {
                const areasAsignadas = areasConocimiento
                  .filter((a) => a.participantesIds.includes(doc.id))
                  .map((a) => a.nombre);
                const todasAreas = Array.from(new Set([...doc.areas, ...areasAsignadas]));

                return (
                  <div
                    key={doc.id}
                    className={`p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 ${
                      doc.estado === 'Inactivo' ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          <span className="font-mono-tabular text-xs text-slate-400 mr-1.5">
                            #{doc.numero}
                          </span>
                          {doc.titulo ? `${doc.titulo} ` : ''}
                          {doc.apellidosNombres}
                        </div>
                        <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                          CI: {doc.cedula} · {doc.jornada || 'Sin jornada'}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                          doc.estado === 'Activo'
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {doc.estado}
                      </span>
                    </div>

                    {doc.esAutoridad && (
                      <div className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>
                          Autoridad: {doc.cargoAutoridad || 'Directivo'} (no entrega)
                        </span>
                      </div>
                    )}

                    {(todasAreas.length > 0 || doc.cursos) && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                        {todasAreas.length > 0 && (
                          <p className="line-clamp-2">
                            <span className="text-slate-400">Áreas:</span> {todasAreas.join(', ')}
                          </p>
                        )}
                        {doc.cursos && (
                          <p className="line-clamp-2">
                            <span className="text-slate-400">Cursos:</span> {doc.cursos}
                          </p>
                        )}
                      </div>
                    )}

                    {(doc.correo || doc.celular) && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {[doc.correo, doc.celular].filter(Boolean).join(' · ')}
                      </p>
                    )}

                    {isCoordinador && (
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => openEditModal(doc)}
                          className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const nextEstado: EstadoDocente =
                              doc.estado === 'Activo' ? 'Inactivo' : 'Activo';
                            await updateDocente(doc.id, { estado: nextEstado });
                            notify(
                              `${doc.apellidosNombres} marcado como ${nextEstado}`,
                              'info'
                            );
                          }}
                          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {doc.estado === 'Activo' ? (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              Desactivar
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              Activar
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocToDelete(doc)}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          aria-label="Eliminar docente"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Tabla escritorio (>= 768px) */}
          <div className="hidden md:block rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="px-3 py-3 w-12">N°</th>
                    <th className="px-3 py-3 w-28">Cédula</th>
                    <th className="px-3 py-3 min-w-[230px]">Apellidos y Nombres</th>
                    <th className="px-3 py-3 w-24">Jornada</th>
                    <th className="px-3 py-3 min-w-[160px]">Áreas / Asignaturas</th>
                    <th className="px-3 py-3 min-w-[200px]">Cursos a cargo</th>
                    <th className="px-3 py-3 w-24">Estado</th>
                    {isCoordinador && <th className="px-3 py-3 text-right w-28">Acciones</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {filteredDocentes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={isCoordinador ? 8 : 7}
                        className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                      >
                        No se encontraron docentes con los criterios seleccionados.
                      </td>
                    </tr>
                  ) : (
                    filteredDocentes.map((doc) => {
                      const areasAsignadas = areasConocimiento
                        .filter((a) => a.participantesIds.includes(doc.id))
                        .map((a) => a.nombre);
                      const todasAreas = Array.from(new Set([...doc.areas, ...areasAsignadas]));

                      return (
                        <tr
                          key={doc.id}
                          className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                            doc.estado === 'Inactivo' ? 'opacity-60' : ''
                          }`}
                        >
                          <td className="px-3 py-2.5 font-mono-tabular text-slate-500 dark:text-slate-400">
                            {doc.numero}
                          </td>
                          <td className="px-3 py-2.5 font-mono-tabular text-slate-700 dark:text-slate-300">
                            {doc.cedula}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {doc.titulo ? `${doc.titulo} ` : ''}
                              {doc.apellidosNombres}
                            </div>
                            {doc.esAutoridad ? (
                              <div className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 mt-0.5">
                                <ShieldCheck className="w-3 h-3" />
                                <span>
                                  Autoridad: {doc.cargoAutoridad || 'Directivo'} (no entrega)
                                </span>
                              </div>
                            ) : (
                              (doc.correo || doc.celular) && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {[doc.correo, doc.celular].filter(Boolean).join(' · ')}
                                </div>
                              )
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                            {doc.jornada || '—'}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                            {todasAreas.length > 0 ? todasAreas.join(', ') : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 max-w-[260px]">
                            {doc.cursos || '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`font-medium ${
                                doc.estado === 'Activo'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {doc.estado}
                            </span>
                          </td>
                          {isCoordinador && (
                            <td className="px-3 py-2.5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(doc)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                  title="Editar docente"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const nextEstado: EstadoDocente =
                                      doc.estado === 'Activo' ? 'Inactivo' : 'Activo';
                                    await updateDocente(doc.id, { estado: nextEstado });
                                    notify(
                                      `${doc.apellidosNombres} marcado como ${nextEstado}`,
                                      'info'
                                    );
                                  }}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                  title={doc.estado === 'Activo' ? 'Desactivar' : 'Activar'}
                                >
                                  {doc.estado === 'Activo' ? (
                                    <UserX className="w-3.5 h-3.5" />
                                  ) : (
                                    <UserCheck className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDocToDelete(doc)}
                                  className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                                  title="Eliminar docente"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {isCoordinador && (
        <button
          type="button"
          onClick={openCreateModal}
          className="md:hidden fixed right-4 bottom-20 z-30 w-14 h-14 rounded-full text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] shadow-lg flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Agregar docente"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl h-[100dvh] md:h-auto md:max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none md:rounded-xl shadow-xl flex flex-col overflow-hidden">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingDoc ? 'Editar ficha del docente' : 'Nuevo docente'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDocente} className="flex-1 overflow-y-auto overscroll-contain-y flex flex-col">
              <div className="flex-1 p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    N° *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={numero}
                    onChange={(e) => setNumero(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Cédula *
                  </label>
                  <input
                    type="text"
                    required
                    value={cedula}
                    onChange={(e) => setCedula(e.target.value)}
                    placeholder="1700000000"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Título abreviado
                  </label>
                  <input
                    type="text"
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="MSc., Lic., Lcda., Ing."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Apellidos y Nombres *
                </label>
                <input
                  type="text"
                  required
                  value={apellidosNombres}
                  onChange={(e) => setApellidosNombres(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Jornada
                  </label>
                  <select
                    value={jornada}
                    onChange={(e) => setJornada(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Sin asignar</option>
                    {listas.jornadas.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Estado
                  </label>
                  <select
                    value={estado}
                    onChange={(e) => setEstado(e.target.value as EstadoDocente)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Cursos a cargo
                </label>
                <input
                  type="text"
                  value={cursos}
                  onChange={(e) => setCursos(e.target.value)}
                  placeholder="Ej. 8vo A, 9no B, 1BGU A"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Áreas / Asignaturas (separadas por coma)
                </label>
                <input
                  type="text"
                  value={areasText}
                  onChange={(e) => setAreasText(e.target.value)}
                  placeholder="Ej. Matemática, Física"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Correo institucional
                  </label>
                  <input
                    type="email"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Celular (WhatsApp)
                  </label>
                  <input
                    type="text"
                    value={celular}
                    onChange={(e) => setCelular(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={esAutoridad}
                    onChange={(e) => setEsAutoridad(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300"
                  />
                  <span>Marcar como Autoridad (no entrega documentos docentes)</span>
                </label>
                {esAutoridad && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Cargo directivo
                    </label>
                    <input
                      type="text"
                      value={cargoAutoridad}
                      onChange={(e) => setCargoAutoridad(e.target.value)}
                      placeholder="Ej. Rector (E), Vicerrector"
                      className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}
              </div>

              </div>

              <div className="sticky bottom-0 z-10 px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2 min-h-[44px] md:min-h-0 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-4 py-2 min-h-[44px] md:min-h-0 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
                >
                  {editingDoc ? 'Guardar cambios' : 'Agregar docente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(docToDelete)}
        title="Eliminar docente"
        message={`¿Está seguro de eliminar a ${docToDelete?.apellidosNombres}? También se eliminarán sus registros de entrega asociados.`}
        confirmLabel="Eliminar definitivamente"
        onConfirm={async () => {
          if (docToDelete) {
            await deleteDocente(docToDelete.id);
            notify('Docente eliminado de la nómina', 'info');
            setDocToDelete(null);
          }
        }}
        onCancel={() => setDocToDelete(null)}
      />
    </div>
  );
};
