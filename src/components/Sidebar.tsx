import React from 'react';
import {
  LayoutDashboard,
  Users,
  ClipboardCheck,
  BookOpen,
  FileSpreadsheet,
  FolderKanban,
  FileBarChart2,
  FileCheck2,
  ScrollText,
  Settings,
  UserCog,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { InstitucionConfig, NavTabId, RolUsuario, SeccionConfig } from '../types';
import { APP_VERSION } from '../utils/version';

interface SidebarProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  institucion: InstitucionConfig;
  secciones: SeccionConfig[];
  rol: RolUsuario;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onToggleTheme: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  institucion,
  secciones,
  rol,
  mobileOpen,
  onCloseMobile,
  onToggleTheme,
}) => {
  const isCoordinador = rol === 'coordinador';
  const isLector = rol === 'lector';

  const getSeccionIcon = (tipo: SeccionConfig['tipo']) => {
    switch (tipo) {
      case 'gestion':
        return ClipboardCheck;
      case 'planificaciones':
        return BookOpen;
      case 'evaluaciones':
        return FileSpreadsheet;
      case 'revisiones':
        return FileCheck2;
      default:
        return FolderKanban;
    }
  };

  const navItemClass = (isActive: boolean) =>
    `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
      isActive
        ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] dark:text-white dark:bg-[var(--brand-primary)]/30 font-semibold'
        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
    }`;

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {institucion.logoIzquierdo ? (
            <img
              src={institucion.logoIzquierdo}
              alt="Logo institucional"
              className="w-10 h-10 rounded-lg object-contain border border-slate-200 dark:border-slate-700 bg-white shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-display font-bold text-sm shrink-0"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              CP
            </div>
          )}
          <div className="min-w-0">
            <p className="font-display font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
              Control de Entregas
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {institucion.ciudad} · {institucion.anioLectivo}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="md:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Cerrar menú"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-6">
        <div className="space-y-1">
          <p className="px-3 pb-1 text-xs font-medium text-slate-400 dark:text-slate-500">
            General
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectTab('dashboard');
              onCloseMobile();
            }}
            className={navItemClass(activeTab === 'dashboard')}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span className="truncate">Panel principal</span>
          </button>
          {!isLector && (
            <button
              type="button"
              onClick={() => {
                onSelectTab('docentes');
                onCloseMobile();
              }}
              className={navItemClass(activeTab === 'docentes')}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span className="truncate">Nómina de docentes</span>
            </button>
          )}
        </div>

        {!isLector && (
          <div className="space-y-1">
            <p className="px-3 pb-1 text-xs font-medium text-slate-400 dark:text-slate-500">
              Secciones de entrega
            </p>
            {secciones
              .filter((s) => s.activa)
              .map((sec) => {
                const Icon = getSeccionIcon(sec.tipo);
                const tabId: NavTabId = `seccion:${sec.id}`;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(tabId);
                      onCloseMobile();
                    }}
                    className={navItemClass(activeTab === tabId)}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{sec.nombre}</span>
                  </button>
                );
              })}
          </div>
        )}

        <div className="space-y-1">
          <p className="px-3 pb-1 text-xs font-medium text-slate-400 dark:text-slate-500">
            Gestión institucional
          </p>
          {!isLector && (
            <button
              type="button"
              onClick={() => {
                onSelectTab('comunicados');
                onCloseMobile();
              }}
              className={navItemClass(activeTab === 'comunicados')}
            >
              <ScrollText className="w-4 h-4 shrink-0" />
              <span className="truncate">Memorándums y Comunicados</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onSelectTab('reportes');
              onCloseMobile();
            }}
            className={navItemClass(activeTab === 'reportes')}
          >
            <FileBarChart2 className="w-4 h-4 shrink-0" />
            <span className="truncate">Reportes y Constancias</span>
          </button>
          {isCoordinador && (
            <>
              <button
                type="button"
                onClick={() => {
                  onSelectTab('usuarios');
                  onCloseMobile();
                }}
                className={navItemClass(activeTab === 'usuarios')}
              >
                <UserCog className="w-4 h-4 shrink-0" />
                <span className="truncate">Usuarios y Roles</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectTab('configuracion');
                  onCloseMobile();
                }}
                className={navItemClass(activeTab === 'configuracion')}
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span className="truncate">Configuración</span>
              </button>
            </>
          )}
        </div>
      </nav>

      {/* Bottom Institutional Summary & Theme Toggle */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
          <p className="font-medium text-slate-700 dark:text-slate-200 truncate">
            {institucion.nombre}
          </p>
          <p className="font-mono-tabular">AMIE: {institucion.codigoAmie || '—'} · <span className="text-[11px] font-semibold text-[var(--brand-primary)] dark:text-sky-400">v{APP_VERSION}</span></p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <span>{institucion.modoOscuro ? 'Modo oscuro activo' : 'Modo claro activo'}</span>
          {institucion.modoOscuro ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-500" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar (>= 768px) */}
      <aside className="hidden md:block w-[240px] lg:w-[264px] shrink-0 h-[100dvh] sticky top-0">
        {content}
      </aside>

      {/* Mobile Drawer (fallback if needed) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{content}</div>
        </div>
      )}
    </>
  );
};
