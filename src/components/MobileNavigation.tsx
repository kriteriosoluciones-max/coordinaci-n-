import React from 'react';
import {
  LayoutDashboard,
  ClipboardCheck,
  BookOpen,
  FileSpreadsheet,
  MoreHorizontal,
  Users,
  FileBarChart2,
  UserCog,
  Settings,
  LogOut,
  Sun,
  Moon,
  FolderKanban,
  FileCheck2,
  ScrollText,
  Download,
  X,
} from 'lucide-react';
import { InstitucionConfig, NavTabId, RolUsuario, SeccionConfig, UsuarioPerfil } from '../types';

const ROL_LABELS: Record<RolUsuario, string> = {
  coordinador: 'Coordinador',
  jefe_area: 'Jefe de Área',
  lector: 'Lector',
};

interface MobileBottomNavProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  secciones: SeccionConfig[];
  rol: RolUsuario;
  moreOpen: boolean;
  onOpenMore: () => void;
  onBlockedTap?: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  secciones,
  rol,
  moreOpen,
  onOpenMore,
  onBlockedTap,
}) => {
  const isLector = rol === 'lector';

  const gestionSec =
    secciones.find((s) => s.activa && s.tipo === 'gestion') ||
    secciones.find((s) => s.tipo === 'gestion');
  const planSec =
    secciones.find((s) => s.activa && s.tipo === 'planificaciones') ||
    secciones.find((s) => s.tipo === 'planificaciones');
  const evalSec =
    secciones.find((s) => s.activa && s.tipo === 'evaluaciones') ||
    secciones.find((s) => s.tipo === 'evaluaciones');

  const gestionTab: NavTabId = `seccion:${gestionSec?.id || 'sec-gestion'}`;
  const planTab: NavTabId = `seccion:${planSec?.id || 'sec-planificaciones'}`;
  const evalTab: NavTabId = `seccion:${evalSec?.id || 'sec-evaluaciones'}`;

  const isMoreActive =
    moreOpen ||
    activeTab === 'docentes' ||
    activeTab === 'comunicados' ||
    activeTab === 'reportes' ||
    activeTab === 'usuarios' ||
    activeTab === 'configuracion' ||
    (activeTab.startsWith('seccion:') &&
      activeTab !== gestionTab &&
      activeTab !== planTab &&
      activeTab !== evalTab);

  const items = [
    {
      id: 'dashboard',
      label: 'Inicio',
      icon: LayoutDashboard,
      active: !moreOpen && activeTab === 'dashboard',
      disabled: false,
      onClick: () => onSelectTab('dashboard'),
    },
    {
      id: 'gestion',
      label: 'Gestión',
      icon: ClipboardCheck,
      active: !moreOpen && activeTab === gestionTab,
      disabled: isLector,
      onClick: () => (isLector ? onBlockedTap?.() : onSelectTab(gestionTab)),
    },
    {
      id: 'planificaciones',
      label: 'Planificac.',
      icon: BookOpen,
      active: !moreOpen && activeTab === planTab,
      disabled: isLector,
      onClick: () => (isLector ? onBlockedTap?.() : onSelectTab(planTab)),
    },
    {
      id: 'evaluaciones',
      label: 'Evaluaciones',
      icon: FileSpreadsheet,
      active: !moreOpen && activeTab === evalTab,
      disabled: isLector,
      onClick: () => (isLector ? onBlockedTap?.() : onSelectTab(evalTab)),
    },
    {
      id: 'more',
      label: 'Más',
      icon: MoreHorizontal,
      active: isMoreActive,
      disabled: false,
      onClick: onOpenMore,
    },
  ];

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`flex flex-col items-center justify-center gap-1 px-1 min-h-[48px] transition-colors ${
                item.active
                  ? 'text-[var(--brand-primary)] dark:text-sky-400 font-semibold'
                  : item.disabled
                  ? 'text-slate-300 dark:text-slate-600'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <div
                className={`p-1 rounded-lg transition-colors ${
                  item.active ? 'bg-[var(--brand-primary-soft)]' : ''
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-[11px] leading-none truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

interface MobileMoreSheetProps {
  open: boolean;
  onClose: () => void;
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  usuario: UsuarioPerfil;
  institucion: InstitucionConfig;
  secciones: SeccionConfig[];
  onToggleTheme: () => void;
  onSignOut: () => void;
  isInstallable: boolean;
  onInstall: () => void;
}

export const MobileMoreSheet: React.FC<MobileMoreSheetProps> = ({
  open,
  onClose,
  activeTab,
  onSelectTab,
  usuario,
  institucion,
  secciones,
  onToggleTheme,
  onSignOut,
  isInstallable,
  onInstall,
}) => {
  if (!open) return null;

  const isCoordinador = usuario.rol === 'coordinador';
  const isLector = usuario.rol === 'lector';

  const secondarySections = secciones.filter(
    (s) => s.activa && (s.tipo === 'revisiones' || s.tipo === 'personalizada')
  );

  const initials = usuario.nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleGo = (tab: NavTabId) => {
    onSelectTab(tab);
    onClose();
  };

  const itemClass = (active: boolean) =>
    `w-full flex items-center gap-3 px-4 py-3 min-h-[48px] rounded-xl text-sm font-medium transition-colors text-left ${
      active
        ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] dark:text-sky-300 font-semibold'
        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 md:hidden flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Más opciones"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full bg-white dark:bg-slate-900 rounded-t-2xl border-t border-slate-200 dark:border-slate-800 shadow-2xl max-h-[85dvh] flex flex-col pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {/* Drag handle & Header */}
        <div className="pt-2.5 pb-3 px-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-3" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-display font-bold text-sm shrink-0"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {initials || 'CP'}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {usuario.nombre}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {ROL_LABELS[usuario.rol]} · {institucion.nombre}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Cerrar menú"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Options list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 overscroll-contain-y">
          {!isLector && (
            <button
              type="button"
              onClick={() => handleGo('docentes')}
              className={itemClass(activeTab === 'docentes')}
            >
              <Users className="w-5 h-5 shrink-0" />
              <span>Nómina de docentes</span>
            </button>
          )}

          {!isLector &&
            secondarySections.map((sec) => {
              const Icon = sec.tipo === 'revisiones' ? FileCheck2 : FolderKanban;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handleGo(`seccion:${sec.id}`)}
                  className={itemClass(activeTab === `seccion:${sec.id}`)}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="truncate">{sec.nombre}</span>
                </button>
              );
            })}

          {!isLector && (
            <button
              type="button"
              onClick={() => handleGo('comunicados')}
              className={itemClass(activeTab === 'comunicados')}
            >
              <ScrollText className="w-5 h-5 shrink-0" />
              <span>Memorándums y Comunicados</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleGo('reportes')}
            className={itemClass(activeTab === 'reportes')}
          >
            <FileBarChart2 className="w-5 h-5 shrink-0" />
            <span>Reportes y Constancias</span>
          </button>

          {isCoordinador && (
            <>
              <button
                type="button"
                onClick={() => handleGo('usuarios')}
                className={itemClass(activeTab === 'usuarios')}
              >
                <UserCog className="w-5 h-5 shrink-0" />
                <span>Usuarios y Roles</span>
              </button>

              <button
                type="button"
                onClick={() => handleGo('configuracion')}
                className={itemClass(activeTab === 'configuracion')}
              >
                <Settings className="w-5 h-5 shrink-0" />
                <span>Configuración</span>
              </button>
            </>
          )}

          <div className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
            {isInstallable && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onInstall();
                }}
                className="w-full flex items-center gap-3 px-4 py-3 min-h-[48px] rounded-xl text-sm font-medium text-[var(--brand-primary)] dark:text-sky-300 bg-[var(--brand-primary-soft)] text-left"
              >
                <Download className="w-5 h-5 shrink-0" />
                <span>Instalar aplicación en el teléfono</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full flex items-center justify-between px-4 py-3 min-h-[48px] rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span className="flex items-center gap-3">
                {institucion.modoOscuro ? (
                  <Sun className="w-5 h-5 text-amber-400 shrink-0" />
                ) : (
                  <Moon className="w-5 h-5 text-slate-500 shrink-0" />
                )}
                <span>
                  {institucion.modoOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onSignOut();
              }}
              className="w-full flex items-center gap-3 px-4 py-3 min-h-[48px] rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-left"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
