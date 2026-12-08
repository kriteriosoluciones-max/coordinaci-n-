import React from 'react';
import {
  formatPct,
  getComplianceColorHex,
  getComplianceTextClass,
} from '../utils/statusStyles';

interface ComplianceBarProps {
  entregados: number;
  totalEsperado: number;
  label?: string;
  compact?: boolean;
}

export const ComplianceBar: React.FC<ComplianceBarProps> = ({
  entregados,
  totalEsperado,
  label,
  compact = false,
}) => {
  const { pctNumber, pctLabel } = formatPct(entregados, totalEsperado);
  const barColor = getComplianceColorHex(pctNumber);
  const textColorCls = getComplianceTextClass(pctNumber);

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <div className="flex items-center justify-between gap-3 text-xs">
        {label ? (
          <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
            {label}
          </span>
        ) : (
          <span className="text-slate-500 dark:text-slate-400 font-mono-tabular">
            {entregados} / {totalEsperado} entregado(s)
          </span>
        )}
        <div className="flex items-center gap-2 shrink-0">
          {label && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
              {entregados}/{totalEsperado}
            </span>
          )}
          <span className={`font-mono-tabular font-bold ${textColorCls}`}>
            {pctLabel}
          </span>
        </div>
      </div>
      <div
        className={`w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden ${
          compact ? 'h-2' : 'h-2.5'
        }`}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${Math.min(100, pctNumber)}%`,
            backgroundColor: barColor,
          }}
        />
      </div>
    </div>
  );
};
