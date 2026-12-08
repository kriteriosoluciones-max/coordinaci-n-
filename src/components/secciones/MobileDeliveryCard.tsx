import React, { useState } from 'react';
import { Check, MessageSquarePlus, ChevronUp } from 'lucide-react';
import { Docente, EstadoSimpleConfig } from '../../types';
import { formatFechaEcuador } from '../../utils/dateUtils';
import { getEstadoStyleByName } from '../../utils/statusStyles';

interface MobileDeliveryCardProps {
  numeroDisplay?: number;
  docente: Docente;
  entregado: boolean;
  fecha?: string;
  observacion?: string;
  canEdit: boolean;
  badge?: React.ReactNode;
  showEstado?: boolean;
  estadoNombre?: string;
  estadosEntrega?: EstadoSimpleConfig[];
  onToggleEntregado: (next: boolean) => void;
  onChangeEstado?: (estadoNombre: string) => void;
  onChangeObservacion: (observacion: string) => void;
}

export const MobileDeliveryCard: React.FC<MobileDeliveryCardProps> = ({
  numeroDisplay,
  docente,
  entregado,
  fecha,
  observacion = '',
  canEdit,
  badge,
  showEstado = false,
  estadoNombre = '',
  estadosEntrega = [],
  onToggleEntregado,
  onChangeEstado,
  onChangeObservacion,
}) => {
  const [obsOpen, setObsOpen] = useState(Boolean(observacion));

  const style = getEstadoStyleByName(estadoNombre, estadosEntrega);

  const handleCardTap = () => {
    if (!canEdit) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore vibration errors
      }
    }
    onToggleEntregado(!entregado);
  };

  return (
    <div
      onClick={handleCardTap}
      className={`rounded-xl border p-3.5 transition-colors select-none ${
        canEdit ? 'cursor-pointer active:scale-[0.995]' : ''
      } ${
        entregado
          ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/70'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-mono-tabular text-slate-400 dark:text-slate-500">
              #{numeroDisplay ?? docente.numero}
            </span>
            {badge}
          </div>
          <p className="text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug mt-0.5">
            {docente.titulo ? `${docente.titulo} ` : ''}
            {docente.apellidosNombres}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {docente.jornada || 'Sin jornada'}
            {docente.cursos ? ` · ${docente.cursos}` : ''}
            {fecha ? ` · ${formatFechaEcuador(fecha)}` : ''}
          </p>
        </div>

        {/* 48x48 touch target with 28px visual check */}
        <button
          type="button"
          disabled={!canEdit}
          aria-pressed={entregado}
          aria-label={`Marcar entrega de ${docente.apellidosNombres}`}
          onClick={(e) => {
            e.stopPropagation();
            handleCardTap();
          }}
          className="w-12 h-12 shrink-0 flex items-center justify-center rounded-xl disabled:opacity-60"
        >
          <span
            className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center transition-colors ${
              entregado
                ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-transparent'
            }`}
          >
            <Check className="w-5 h-5" strokeWidth={3} />
          </span>
        </button>
      </div>

      {/* Estado selector below when applicable */}
      {showEstado && onChangeEstado && (
        <div
          className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800"
          onClick={(e) => e.stopPropagation()}
        >
          <select
            disabled={!canEdit}
            value={estadoNombre}
            onChange={(e) => onChangeEstado(e.target.value)}
            aria-label={`Estado de ${docente.apellidosNombres}`}
            className={`w-full min-h-[44px] px-3 py-2 text-base font-medium rounded-lg border disabled:opacity-75 ${
              estadoNombre
                ? `${style.bg} ${style.text} ${style.border}`
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <option value="">Sin estado / Pendiente</option>
            {estadosEntrega.map((est) => (
              <option key={est.id} value={est.nombre}>
                {est.nombre}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Collapsible observation */}
      <div
        className="mt-2.5 flex flex-col gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setObsOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {obsOpen ? (
              <>
                <ChevronUp className="w-4 h-4" />
                Ocultar observación
              </>
            ) : (
              <>
                <MessageSquarePlus className="w-4 h-4 text-[var(--brand-primary)] dark:text-sky-400" />
                {observacion ? 'Editar observación' : '+ Observación'}
              </>
            )}
          </button>

          {!obsOpen && observacion && (
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[58%]">
              {observacion}
            </span>
          )}
        </div>

        {obsOpen && (
          <input
            type="text"
            disabled={!canEdit}
            value={observacion}
            onChange={(e) => onChangeObservacion(e.target.value)}
            placeholder={canEdit ? 'Escribir observación opcional...' : 'Sin observación'}
            className="w-full min-h-[44px] px-3 py-2 text-base rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-70"
          />
        )}
      </div>
    </div>
  );
};
