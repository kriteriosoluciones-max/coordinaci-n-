import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  CheckCheck,
  Square,
  Trash2,
  FileBarChart2,
  FolderKanban,
  X,
} from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import { SeccionConfig } from '../../types';
import { formatFechaEcuador } from '../../utils/dateUtils';
import { formatPct, getComplianceColorHex, getEstadoStyleByName } from '../../utils/statusStyles';
import { ComplianceBar } from '../ComplianceBar';
import { ConfirmModal } from '../ConfirmModal';
import {
  InformeCumplimientoData,
  InformeCumplimientoModal,
} from '../InformeCumplimiento';
import { MobileDeliveryCard } from './MobileDeliveryCard';

interface PersonalizadaViewProps {
  seccion: SeccionConfig;
}

export const PersonalizadaView: React.FC<PersonalizadaViewProps> = ({ seccion }) => {
  const {
    state,
    isCoordinador,
    addItemPersonalizado,
    deleteItemPersonalizado,
    setEntregaPersonalizada,
    batchSetPersonalizada,
    notify,
  } = useAppStore();

  const { docentes, itemsPersonalizados, listas, institucion } = state;

  const docentesActivos = useMemo(
    () => docentes.filter((d) => !d.esAutoridad && d.estado === 'Activo'),
    [docentes]
  );

  const itemsSeccion = useMemo(
    () => itemsPersonalizados.filter((i) => i.seccionId === seccion.id),
    [itemsPersonalizados, seccion.id]
  );

  const [selectedItemId, setSelectedItemId] = useState<string>(itemsSeccion[0]?.id || '');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [nombreInput, setNombreInput] = useState('');
  const [tipoInput, setTipoInput] = useState('Documento general');
  const [fechaLimiteInput, setFechaLimiteInput] = useState('');
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [informeData, setInformeData] = useState<InformeCumplimientoData | null>(null);

  const activeItem = useMemo(
    () => itemsSeccion.find((i) => i.id === selectedItemId) || itemsSeccion[0] || null,
    [itemsSeccion, selectedItemId]
  );

  const globalStats = useMemo(() => {
    const totalEsperado = itemsSeccion.length * docentesActivos.length;
    let entregados = 0;
    itemsSeccion.forEach((item) => {
      docentesActivos.forEach((d) => {
        if (item.entregas[d.id]?.entregado) entregados += 1;
      });
    });
    return { entregados, totalEsperado };
  }, [itemsSeccion, docentesActivos]);

  const activeItemStats = useMemo(() => {
    if (!activeItem) return { entregados: 0, totalEsperado: 0 };
    let entregados = 0;
    docentesActivos.forEach((d) => {
      if (activeItem.entregas[d.id]?.entregado) entregados += 1;
    });
    return { entregados, totalEsperado: docentesActivos.length };
  }, [activeItem, docentesActivos]);

  const activeItemPct = formatPct(
    activeItemStats.entregados,
    activeItemStats.totalEsperado
  );

  const filteredDocentes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docentesActivos.filter(
      (d) =>
        !q ||
        d.apellidosNombres.toLowerCase().includes(q) ||
        d.cedula.includes(q)
    );
  }, [docentesActivos, search]);

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreInput.trim()) return;
    const id = await addItemPersonalizado(
      seccion.id,
      nombreInput.trim(),
      tipoInput.trim() || 'Entrega',
      fechaLimiteInput || undefined
    );
    setSelectedItemId(id);
    setModalOpen(false);
    setNombreInput('');
    setFechaLimiteInput('');
    notify('Registro creado');
  };

  const handleOpenInforme = () => {
    if (!activeItem) return;
    const filas = docentesActivos.map((d, idx) => {
      const reg = activeItem.entregas[d.id];
      const entrego = Boolean(reg?.entregado);
      return {
        numero: idx + 1,
        docente: d,
        entrego,
        estado: reg?.estado || (entrego ? 'Entregado' : 'Pendiente'),
        fechaEntrega: reg?.fecha || '',
        observacion: reg?.observacion || '',
      };
    });

    setInformeData({
      tituloSeccion: seccion.nombre,
      seccionNombre: seccion.nombre,
      periodoNombre: activeItem.nombre,
      subtituloFiltro: `${activeItem.nombre} (${activeItem.tipo})`,
      filas,
    });
  };

  return (
    <div className="space-y-4 sm:space-y-5">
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
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              disabled={!activeItem}
              onClick={handleOpenInforme}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              <FileBarChart2 className="w-4 h-4" />
              Generar informe
            </button>
            {isCoordinador && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Nueva entrega
              </button>
            )}
          </div>
        </div>

        <ComplianceBar
          label={`Cumplimiento general en ${seccion.nombre}`}
          entregados={globalStats.entregados}
          totalEsperado={globalStats.totalEsperado}
        />
      </div>

      {itemsSeccion.length === 0 ? (
        <div className="p-8 sm:p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <FolderKanban className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Sin entregas creadas en {seccion.nombre}
          </p>
          {isCoordinador && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)]"
            >
              <Plus className="w-4 h-4" />
              Crear primera entrega
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-3 px-3 sm:mx-0 sm:px-0">
            {itemsSeccion.map((item) => {
              let count = 0;
              docentesActivos.forEach((d) => {
                if (item.entregas[d.id]?.entregado) count += 1;
              });
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedItemId(item.id)}
                  className={`cursor-pointer min-w-[220px] sm:min-w-0 shrink-0 p-3.5 sm:p-4 rounded-xl border ${
                    activeItem?.id === item.id
                      ? 'bg-white dark:bg-slate-900 border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.nombre}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.tipo}
                        {item.fechaLimite ? ` · Límite: ${formatFechaEcuador(item.fechaLimite)}` : ''}
                      </p>
                    </div>
                    {isCoordinador && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setItemToDelete(item.id);
                        }}
                        className="p-2 -m-1 text-slate-400 hover:text-rose-600"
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

          {activeItem && (
            <>
              <div className="sticky top-14 md:static z-20 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 space-y-3 shadow-xs md:shadow-none">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {activeItem.nombre}
                  </h3>
                  <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md">
                    {activeItemStats.entregados} de {activeItemStats.totalEsperado} ({activeItemPct.pctLabel})
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, activeItemPct.pctNumber)}%`,
                      backgroundColor: getComplianceColorHex(activeItemPct.pctNumber),
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar docente..."
                      className="w-full pl-9 pr-3 py-2 min-h-[44px] sm:min-h-0 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  {isCoordinador && (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={async () => {
                          await batchSetPersonalizada(
                            seccion.id,
                            activeItem.id,
                            filteredDocentes.map((d) => d.id),
                            true
                          );
                          notify('Docentes visibles marcados como entregados');
                        }}
                        className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Marcar todos
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await batchSetPersonalizada(
                            seccion.id,
                            activeItem.id,
                            filteredDocentes.map((d) => d.id),
                            false
                          );
                          notify('Docentes visibles desmarcados', 'info');
                        }}
                        className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      >
                        <Square className="w-3.5 h-3.5" />
                        Desmarcar todos
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl md:bg-white md:dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 overflow-hidden">
                {/* Mobile Cards (< 768px) */}
                <div className="md:hidden space-y-2.5 overscroll-contain-y">
                  {filteredDocentes.map((doc) => {
                    const reg = activeItem.entregas[doc.id];
                    const entregado = Boolean(reg?.entregado);
                    return (
                      <MobileDeliveryCard
                        key={doc.id}
                        docente={doc}
                        entregado={entregado}
                        fecha={reg?.fecha}
                        observacion={reg?.observacion || ''}
                        canEdit={isCoordinador}
                        showEstado
                        estadoNombre={reg?.estado || ''}
                        estadosEntrega={listas.estadosEntrega}
                        onToggleEntregado={(next) =>
                          setEntregaPersonalizada(seccion.id, activeItem.id, doc.id, {
                            entregado: next,
                          })
                        }
                        onChangeEstado={(estadoNombre) =>
                          setEntregaPersonalizada(seccion.id, activeItem.id, doc.id, {
                            estadoNombre,
                            entregado: estadoNombre ? true : entregado,
                          })
                        }
                        onChangeObservacion={(observacion) =>
                          setEntregaPersonalizada(seccion.id, activeItem.id, doc.id, {
                            observacion,
                          })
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
                        <th className="px-3 py-3 min-w-[220px]">Docente</th>
                        <th className="px-3 py-3 w-28 text-center">Entregado</th>
                        <th className="px-3 py-3 w-48">Estado</th>
                        <th className="px-3 py-3 w-24">Fecha</th>
                        <th className="px-3 py-3 min-w-[200px]">Observación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                      {filteredDocentes.map((doc) => {
                        const reg = activeItem.entregas[doc.id];
                        const entregado = Boolean(reg?.entregado);
                        const estadoNombre = reg?.estado || '';
                        const style = getEstadoStyleByName(estadoNombre, listas.estadosEntrega);

                        return (
                          <tr key={doc.id}>
                            <td className="px-3 py-2.5 font-mono-tabular text-slate-500">
                              {doc.numero}
                            </td>
                            <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                              {doc.titulo ? `${doc.titulo} ` : ''}
                              {doc.apellidosNombres}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <input
                                type="checkbox"
                                disabled={!isCoordinador}
                                checked={entregado}
                                onChange={(e) =>
                                  setEntregaPersonalizada(seccion.id, activeItem.id, doc.id, {
                                    entregado: e.target.checked,
                                  })
                                }
                                className="w-4 h-4 rounded border-slate-300 accent-emerald-600"
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              <select
                                disabled={!isCoordinador}
                                value={estadoNombre}
                                onChange={(e) =>
                                  setEntregaPersonalizada(seccion.id, activeItem.id, doc.id, {
                                    estadoNombre: e.target.value,
                                    entregado: e.target.value ? true : entregado,
                                  })
                                }
                                className={`w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border disabled:opacity-75 ${
                                  estadoNombre
                                    ? `${style.bg} ${style.text} ${style.border}`
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                                }`}
                              >
                                <option value="">Sin estado</option>
                                {listas.estadosEntrega.map((est) => (
                                  <option key={est.id} value={est.nombre}>
                                    {est.nombre}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2.5 font-mono-tabular">
                              {reg?.fecha ? formatFechaEcuador(reg.fecha) : '—'}
                            </td>
                            <td className="px-3 py-2.5">
                              <input
                                type="text"
                                disabled={!isCoordinador}
                                value={reg?.observacion || ''}
                                onChange={(e) =>
                                  setEntregaPersonalizada(seccion.id, activeItem.id, doc.id, {
                                    observacion: e.target.value,
                                  })
                                }
                                placeholder={isCoordinador ? 'Observación...' : '—'}
                                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-70"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* Mobile Floating Action Button (+) */}
      {isCoordinador && (
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="md:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 w-14 h-14 rounded-full text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform"
          style={{ backgroundColor: 'var(--brand-primary)' }}
          aria-label="Nueva entrega"
          title="Nueva entrega"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {modalOpen && isCoordinador && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full h-[100dvh] md:h-auto md:max-w-md bg-white dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 rounded-none md:rounded-xl shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Nueva entrega — {seccion.nombre}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCrear} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain-y">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nombre *
                  </label>
                  <input
                    type="text"
                    required
                    value={nombreInput}
                    onChange={(e) => setNombreInput(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Tipo
                  </label>
                  <input
                    type="text"
                    value={tipoInput}
                    onChange={(e) => setTipoInput(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Fecha límite (opcional)
                  </label>
                  <input
                    type="date"
                    value={fechaLimiteInput}
                    onChange={(e) => setFechaLimiteInput(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-tabular"
                  />
                </div>
              </div>
              <div className="sticky bottom-0 px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)]"
                >
                  Crear
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(itemToDelete)}
        title="Eliminar entrega"
        message="¿Está seguro de eliminar este registro?"
        confirmLabel="Eliminar"
        onConfirm={async () => {
          if (itemToDelete) {
            await deleteItemPersonalizado(itemToDelete);
            notify('Registro eliminado', 'info');
            setItemToDelete(null);
          }
        }}
        onCancel={() => setItemToDelete(null)}
      />

      <InformeCumplimientoModal
        open={Boolean(informeData)}
        institucion={institucion}
        data={informeData}
        onClose={() => setInformeData(null)}
        onNotify={(msg, type) => notify(msg, type)}
      />
    </div>
  );
};
