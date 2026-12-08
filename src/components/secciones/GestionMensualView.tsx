import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  CheckCheck,
  Square,
  Trash2,
  FileBarChart2,
  FileSignature,
  Calendar,
  X,
  Table2,
  ListChecks,
} from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import { SeccionConfig } from '../../types';
import { formatFechaEcuador } from '../../utils/dateUtils';
import { formatPct, getComplianceColorHex } from '../../utils/statusStyles';
import { ComplianceBar } from '../ComplianceBar';
import { ConfirmModal } from '../ConfirmModal';
import {
  InformeCumplimientoData,
  InformeCumplimientoModal,
} from '../InformeCumplimiento';
import { HojaFirmasGestionModal } from './HojaFirmasGestionModal';
import { MobileDeliveryCard } from './MobileDeliveryCard';

interface GestionMensualViewProps {
  seccion: SeccionConfig;
}

const MESES = [
  { num: 1, label: 'Enero' },
  { num: 2, label: 'Febrero' },
  { num: 3, label: 'Marzo' },
  { num: 4, label: 'Abril' },
  { num: 5, label: 'Mayo' },
  { num: 6, label: 'Junio' },
  { num: 7, label: 'Julio' },
  { num: 8, label: 'Agosto' },
  { num: 9, label: 'Septiembre' },
  { num: 10, label: 'Octubre' },
  { num: 11, label: 'Noviembre' },
  { num: 12, label: 'Diciembre' },
];

export const GestionMensualView: React.FC<GestionMensualViewProps> = ({ seccion }) => {
  const {
    state,
    isCoordinador,
    addMesGestion,
    deleteMesGestion,
    setEntregaGestion,
    batchSetGestion,
    notify,
  } = useAppStore();

  const { docentes, mesesGestion, listas, institucion } = state;

  const docentesActivos = useMemo(
    () => docentes.filter((d) => !d.esAutoridad && d.estado === 'Activo'),
    [docentes]
  );

  const [selectedMesId, setSelectedMesId] = useState<string>(mesesGestion[0]?.id || '');
  const [vistaModo, setVistaModo] = useState<'lista' | 'matriz'>('lista');
  const [search, setSearch] = useState('');
  const [jornadaFiltro, setJornadaFiltro] = useState('Todas');

  const [nuevoMesOpen, setNuevoMesOpen] = useState(false);
  const [mesInput, setMesInput] = useState(new Date().getMonth() + 1);
  const [anioInput, setAnioInput] = useState(new Date().getFullYear());
  const [fechaLimiteInput, setFechaLimiteInput] = useState('');

  const [mesToDelete, setMesToDelete] = useState<string | null>(null);
  const [informeData, setInformeData] = useState<InformeCumplimientoData | null>(null);
  const [hojaFirmasOpen, setHojaFirmasOpen] = useState(false);

  const activeMes = useMemo(
    () => mesesGestion.find((m) => m.id === selectedMesId) || mesesGestion[0] || null,
    [mesesGestion, selectedMesId]
  );

  const filteredDocentes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docentesActivos.filter((d) => {
      if (q) {
        const hit =
          d.apellidosNombres.toLowerCase().includes(q) ||
          d.cedula.includes(q) ||
          d.cursos.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (jornadaFiltro !== 'Todas' && d.jornada !== jornadaFiltro) return false;
      return true;
    });
  }, [docentesActivos, search, jornadaFiltro]);

  // Global compliance across all created months
  const globalStats = useMemo(() => {
    const totalEsperado = mesesGestion.length * docentesActivos.length;
    let entregados = 0;
    mesesGestion.forEach((m) => {
      docentesActivos.forEach((d) => {
        if (m.entregas[d.id]?.entregado) entregados += 1;
      });
    });
    return { entregados, totalEsperado };
  }, [mesesGestion, docentesActivos]);

  const activeMesStats = useMemo(() => {
    if (!activeMes) return { entregados: 0, totalEsperado: 0 };
    let entregados = 0;
    docentesActivos.forEach((d) => {
      if (activeMes.entregas[d.id]?.entregado) entregados += 1;
    });
    return { entregados, totalEsperado: docentesActivos.length };
  }, [activeMes, docentesActivos]);

  const activeMesPct = formatPct(activeMesStats.entregados, activeMesStats.totalEsperado);

  const handleCrearMes = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = await addMesGestion(mesInput, anioInput, fechaLimiteInput || undefined);
    setSelectedMesId(id);
    setNuevoMesOpen(false);
    setFechaLimiteInput('');
    notify('Mes creado en Gestión Participativa');
  };

  const handleOpenInforme = () => {
    if (!activeMes) return;
    const filas = docentesActivos.map((d, idx) => {
      const reg = activeMes.entregas[d.id];
      const entrego = Boolean(reg?.entregado);
      return {
        numero: idx + 1,
        docente: d,
        entrego,
        estado: entrego ? 'Entregado' : 'Pendiente',
        fechaEntrega: reg?.fecha || '',
        observacion: reg?.observacion || '',
      };
    });

    setInformeData({
      tituloSeccion: seccion.nombre,
      seccionNombre: seccion.nombre,
      periodoNombre: activeMes.nombre,
      subtituloFiltro: `Mes: ${activeMes.nombre}${
        activeMes.fechaLimite
          ? ` · Fecha límite: ${formatFechaEcuador(activeMes.fechaLimite)}`
          : ''
      }`,
      filas,
    });
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Section Header & Global Compliance */}
      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {seccion.descripcion}
            </p>
            {!isCoordinador && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Modo consulta: solo el Coordinador puede registrar o modificar entregas en esta sección.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => setHojaFirmasOpen(true)}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <FileSignature className="w-4 h-4" />
              Hoja de firmas
            </button>
            <button
              type="button"
              disabled={!activeMes}
              onClick={handleOpenInforme}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              <FileBarChart2 className="w-4 h-4" />
              Informe
            </button>
            {isCoordinador && (
              <button
                type="button"
                onClick={() => setNuevoMesOpen(true)}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Nuevo mes
              </button>
            )}
          </div>
        </div>

        <ComplianceBar
          label="Cumplimiento general en Gestión Participativa"
          entregados={globalStats.entregados}
          totalEsperado={globalStats.totalEsperado}
        />
      </div>

      {/* Month Cards / Selector */}
      {mesesGestion.length === 0 ? (
        <div className="p-8 sm:p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <Calendar className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No hay meses creados todavía
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {isCoordinador
              ? 'Cree el primer mes con el botón "+" para llevar el control mensual de entregas de los docentes activos.'
              : 'El coordinador aún no ha creado meses en esta sección.'}
          </p>
          {isCoordinador && (
            <button
              type="button"
              onClick={() => setNuevoMesOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
            >
              <Plus className="w-4 h-4" />
              Crear primer mes
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Month horizontal carousel on mobile, grid on sm+ */}
          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-3 px-3 sm:mx-0 sm:px-0">
            {mesesGestion.map((m) => {
              const isSelected = activeMes?.id === m.id && vistaModo === 'lista';
              let count = 0;
              docentesActivos.forEach((d) => {
                if (m.entregas[d.id]?.entregado) count += 1;
              });
              return (
                <div
                  key={m.id}
                  onClick={() => {
                    setSelectedMesId(m.id);
                    setVistaModo('lista');
                  }}
                  className={`cursor-pointer min-w-[210px] sm:min-w-0 shrink-0 p-3.5 sm:p-4 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {m.nombre}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                        {m.fechaLimite
                          ? `Límite: ${formatFechaEcuador(m.fechaLimite)}`
                          : 'Sin fecha límite'}
                      </p>
                    </div>
                    {isCoordinador && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMesToDelete(m.id);
                        }}
                        className="p-2 -m-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        title="Eliminar mes"
                        aria-label={`Eliminar ${m.nombre}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <ComplianceBar
                    compact
                    entregados={count}
                    totalEsperado={docentesActivos.length}
                  />
                </div>
              );
            })}
          </div>

          {/* View Mode Toggle: Lista vs Matriz docentes × meses */}
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setVistaModo('lista')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-lg transition-colors ${
                  vistaModo === 'lista'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                Lista por mes
              </button>
              <button
                type="button"
                onClick={() => setVistaModo('matriz')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-lg transition-colors ${
                  vistaModo === 'matriz'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                Matriz docentes × meses
              </button>
            </div>
          </div>

          {/* Sticky Mobile Progress + Search + Filter Chips */}
          <div className="sticky top-14 md:static z-20 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 space-y-3 shadow-xs md:shadow-none">
            {vistaModo === 'lista' && activeMes && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {activeMes.nombre}
                  </h3>
                  <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
                    Autoguardado instantáneo · Fecha automática al marcar &ldquo;Entregó&rdquo;
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md">
                    {activeMesStats.entregados} de {activeMesStats.totalEsperado} ({activeMesPct.pctLabel})
                  </span>
                </div>
              </div>
            )}

            {vistaModo === 'lista' && activeMes && (
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, activeMesPct.pctNumber)}%`,
                    backgroundColor: getComplianceColorHex(activeMesPct.pctNumber),
                  }}
                />
              </div>
            )}

            {/* Pinned Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar docente por nombre, cédula o curso..."
                className="w-full pl-9 pr-3 py-2 min-h-[44px] sm:min-h-0 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            {/* Horizontally Scrollable Filter Chips + Batch actions */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 max-w-full">
                {['Todas', ...listas.jornadas].map((j) => {
                  const active = jornadaFiltro === j;
                  return (
                    <button
                      key={j}
                      type="button"
                      onClick={() => setJornadaFiltro(j)}
                      className={`shrink-0 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-full text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {j === 'Todas' ? 'Todas las jornadas' : j}
                    </button>
                  );
                })}
              </div>

              {vistaModo === 'lista' && activeMes && isCoordinador && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={async () => {
                      await batchSetGestion(
                        activeMes.id,
                        filteredDocentes.map((d) => d.id),
                        true
                      );
                      notify('Docentes visibles marcados como entregados');
                    }}
                    className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 whitespace-nowrap"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Marcar todos
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await batchSetGestion(
                        activeMes.id,
                        filteredDocentes.map((d) => d.id),
                        false
                      );
                      notify('Se desmarcaron los docentes visibles', 'info');
                    }}
                    className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Desmarcar todos
                  </button>
                </div>
              )}
            </div>
          </div>

          {vistaModo === 'matriz' ? (
            /* Matrix View: Docentes × Meses with sticky first column */
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto overscroll-contain-y">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <th className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 px-3 py-3 min-w-[180px] sm:min-w-[230px] border-r border-slate-200 dark:border-slate-700">
                        Docente ({filteredDocentes.length})
                      </th>
                      {mesesGestion.map((m) => (
                        <th key={m.id} className="px-3 py-3 text-center min-w-[100px] whitespace-nowrap">
                          {m.nombre}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {filteredDocentes.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 px-3 py-2.5 border-r border-slate-200 dark:border-slate-800">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[170px] sm:max-w-[220px]">
                            {doc.apellidosNombres}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {doc.jornada || 'Sin jornada'}
                          </div>
                        </td>
                        {mesesGestion.map((m) => {
                          const reg = m.entregas[doc.id];
                          const ok = Boolean(reg?.entregado);
                          return (
                            <td key={m.id} className="px-2 py-2 text-center">
                              <button
                                type="button"
                                disabled={!isCoordinador}
                                onClick={() =>
                                  setEntregaGestion(m.id, doc.id, { entregado: !ok })
                                }
                                className={`inline-flex items-center justify-center min-w-[44px] min-h-[40px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                                  ok
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                }`}
                                title={`${doc.apellidosNombres} · ${m.nombre}`}
                              >
                                {ok ? '✓' : '—'}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            activeMes && (
              <div className="rounded-xl md:bg-white md:dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 overflow-hidden">
                {/* Mobile Cards (< 768px) */}
                <div className="md:hidden space-y-2.5 overscroll-contain-y">
                  {filteredDocentes.map((doc) => {
                    const reg = activeMes.entregas[doc.id];
                    return (
                      <MobileDeliveryCard
                        key={doc.id}
                        docente={doc}
                        entregado={Boolean(reg?.entregado)}
                        fecha={reg?.fecha}
                        observacion={reg?.observacion || ''}
                        canEdit={isCoordinador}
                        onToggleEntregado={(next) =>
                          setEntregaGestion(activeMes.id, doc.id, { entregado: next })
                        }
                        onChangeObservacion={(observacion) =>
                          setEntregaGestion(activeMes.id, doc.id, { observacion })
                        }
                      />
                    );
                  })}
                </div>

                {/* Desktop Table (>= 768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <th className="px-3 py-3 w-12">N°</th>
                        <th className="px-3 py-3 min-w-[240px]">Docente</th>
                        <th className="px-3 py-3 w-28 text-center">Entregó</th>
                        <th className="px-3 py-3 w-28">Fecha</th>
                        <th className="px-3 py-3 min-w-[240px]">Observación (opcional)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                      {filteredDocentes.map((doc) => {
                        const reg = activeMes.entregas[doc.id];
                        const entregado = Boolean(reg?.entregado);

                        return (
                          <tr
                            key={doc.id}
                            className={`transition-colors ${
                              entregado
                                ? 'bg-emerald-50/40 dark:bg-emerald-950/15'
                                : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <td className="px-3 py-2.5 font-mono-tabular text-slate-500 dark:text-slate-400">
                              {doc.numero}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {doc.titulo ? `${doc.titulo} ` : ''}
                                {doc.apellidosNombres}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {doc.jornada || 'Sin jornada'}
                                {doc.cursos ? ` · ${doc.cursos}` : ''}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <label
                                className={`inline-flex items-center justify-center gap-2 px-2.5 py-1.5 rounded-lg ${
                                  isCoordinador
                                    ? 'cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800'
                                    : 'cursor-default opacity-80'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  disabled={!isCoordinador}
                                  checked={entregado}
                                  onChange={(e) =>
                                    setEntregaGestion(activeMes.id, doc.id, {
                                      entregado: e.target.checked,
                                    })
                                  }
                                  className="w-4 h-4 rounded border-slate-300 accent-emerald-600"
                                />
                                <span
                                  className={`font-medium ${
                                    entregado
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {entregado ? 'Sí' : 'No'}
                                </span>
                              </label>
                            </td>
                            <td className="px-3 py-2.5 font-mono-tabular text-slate-700 dark:text-slate-300">
                              {reg?.fecha ? formatFechaEcuador(reg.fecha) : '—'}
                            </td>
                            <td className="px-3 py-2.5">
                              <input
                                type="text"
                                disabled={!isCoordinador}
                                value={reg?.observacion || ''}
                                onChange={(e) =>
                                  setEntregaGestion(activeMes.id, doc.id, {
                                    observacion: e.target.value,
                                  })
                                }
                                placeholder={
                                  isCoordinador ? 'Agregar observación opcional...' : '—'
                                }
                                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-70"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}
        </>
      )}

      {/* Mobile Floating Action Button (+) */}
      {isCoordinador && (
        <button
          type="button"
          onClick={() => setNuevoMesOpen(true)}
          className="md:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 w-14 h-14 rounded-full text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform"
          style={{ backgroundColor: 'var(--brand-primary)' }}
          aria-label="Crear nuevo mes"
          title="Nuevo mes"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Modal Nuevo Mes (Fullscreen on mobile, centered on desktop) */}
      {nuevoMesOpen && isCoordinador && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full h-[100dvh] md:h-auto md:max-w-md bg-white dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 rounded-none md:rounded-xl shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Nuevo mes — Gestión Participativa
              </h3>
              <button
                type="button"
                onClick={() => setNuevoMesOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCrearMes} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain-y">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Mes *
                    </label>
                    <select
                      value={mesInput}
                      onChange={(e) => setMesInput(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      {MESES.map((m) => (
                        <option key={m.num} value={m.num}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Año *
                    </label>
                    <input
                      type="number"
                      min={2024}
                      max={2035}
                      required
                      value={anioInput}
                      onChange={(e) => setAnioInput(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Fecha límite (opcional)
                  </label>
                  <input
                    type="date"
                    value={fechaLimiteInput}
                    onChange={(e) => setFechaLimiteInput(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                  />
                </div>
              </div>

              <div className="sticky bottom-0 px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setNuevoMesOpen(false)}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
                >
                  Crear mes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(mesToDelete)}
        title="Eliminar mes"
        message="¿Está seguro de eliminar este mes y sus registros de entrega asociados?"
        confirmLabel="Eliminar mes"
        onConfirm={async () => {
          if (mesToDelete) {
            await deleteMesGestion(mesToDelete);
            notify('Mes eliminado', 'info');
            setMesToDelete(null);
          }
        }}
        onCancel={() => setMesToDelete(null)}
      />

      <InformeCumplimientoModal
        open={Boolean(informeData)}
        institucion={institucion}
        data={informeData}
        onClose={() => setInformeData(null)}
        onNotify={(msg, type) => notify(msg, type)}
      />

      <HojaFirmasGestionModal
        open={hojaFirmasOpen}
        onClose={() => setHojaFirmasOpen(false)}
        institucion={institucion}
        docentes={docentes}
        mesesGestion={mesesGestion}
        defaultMesId={activeMes?.id}
        onNotify={(msg, type) => notify(msg, type)}
      />
    </div>
  );
};
