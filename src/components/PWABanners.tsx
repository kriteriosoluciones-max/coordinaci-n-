import React from 'react';
import {
  CheckCircle2,
  Download,
  RefreshCw,
  Share,
  WifiOff,
  X,
} from 'lucide-react';

interface InstallButtonProps {
  isInstallable: boolean;
  onInstall: () => void;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<InstallButtonProps> = ({
  isInstallable,
  onInstall,
  compact = false,
}) => {
  if (!isInstallable) return null;

  return (
    <button
      type="button"
      onClick={onInstall}
      className={`inline-flex items-center gap-1.5 rounded-lg font-medium text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap shrink-0 transition-colors ${
        compact ? 'px-2.5 py-1.5 text-xs min-h-[36px]' : 'px-3 py-1.5 text-xs min-h-[38px]'
      }`}
      title="Instalar aplicación en este dispositivo"
    >
      <Download className="w-3.5 h-3.5" />
      <span>Instalar</span>
    </button>
  );
};

interface IOSInstallBannerProps {
  visible: boolean;
  onDismiss: () => void;
}

export const IOSInstallBanner: React.FC<IOSInstallBannerProps> = ({
  visible,
  onDismiss,
}) => {
  if (!visible) return null;

  return (
    <div className="bg-slate-900 dark:bg-slate-800 text-white px-4 py-2.5 text-xs border-b border-slate-700">
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Share className="w-4 h-4 text-sky-400 shrink-0" />
          <p className="leading-snug">
            Para instalar: toca <strong>Compartir ⬆</strong> y luego{' '}
            <strong>&lsquo;Agregar a pantalla de inicio&rsquo;</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700/70 shrink-0"
          aria-label="Cerrar indicación"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

interface ConnectivityBannerProps {
  isOnline: boolean;
  recentlySynced: boolean;
}

export const ConnectivityBanner: React.FC<ConnectivityBannerProps> = ({
  isOnline,
  recentlySynced,
}) => {
  if (isOnline && !recentlySynced) return null;

  if (!isOnline) {
    return (
      <div
        role="status"
        className="bg-amber-400 text-amber-950 px-4 py-2 text-xs font-medium border-b border-amber-500/40"
      >
        <div className="max-w-[1440px] mx-auto flex items-center justify-center gap-2 text-center">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Sin conexión – los cambios se guardarán al reconectar</span>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="bg-emerald-600 text-white px-4 py-2 text-xs font-medium border-b border-emerald-700"
    >
      <div className="max-w-[1440px] mx-auto flex items-center justify-center gap-2 text-center">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Sincronizado ✓</span>
      </div>
    </div>
  );
};

interface SWUpdateBannerProps {
  visible: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}

export const SWUpdateBanner: React.FC<SWUpdateBannerProps> = ({
  visible,
  onUpdate,
  onDismiss,
}) => {
  if (!visible) return null;

  return (
    <div
      role="alert"
      className="bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-medium border-b border-black/15"
    >
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
        <span className="truncate">
          Hay una nueva versión disponible
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onUpdate}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white text-slate-900 font-semibold hover:bg-slate-100 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualizar
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1 rounded text-white/80 hover:text-white"
            aria-label="Ocultar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
